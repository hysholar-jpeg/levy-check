// /api/complaint handler: AI off (T15), draft validation, input checks.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { GenerateDeps, Provider, ProviderRequest } from "@/lib/ai";
import { POST } from "@/app/api/complaint/route";
import { buildComplaint } from "@/lib/complaint";
import { evaluate, type Demand } from "@/lib/engine";
import { REGISTER, getAuthority } from "@/lib/engine/data";
import {
  A2_SYSTEM_TEMPLATE,
  complaintLimiter,
  handleComplaint,
} from "@/lib/server/complaint-handler";
import { createRateLimiter } from "@/lib/server/rate-limit";

const enabledEnv = {
  AI_DISABLED: "false",
  AI_PROVIDER: "fake",
  AI_MODEL: "fake-model",
  AI_API_KEY: "sk-test",
};

const demand: Demand = {
  demand_kind: "road_sticker",
  amount_ngn: 2000,
  frequency: null,
  collector_type: "union_association",
  place_type: null,
  receipt: "no",
  lga: null,
  source: "pick",
  confidence: 1,
  missing_fields: [],
};
const verdict = evaluate(demand, REGISTER);
const session = { trade: "keke_okada_rider", demand_name: null, date_iso: "2026-12-18", demand };
const SOURCE = verdict.rule!.source_title;

function post(body: unknown, headers: Record<string, string> = {}): Request {
  return new Request("http://localhost/api/complaint", {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

const goodBody = { verdict, session, authority_id: "A-OMBUD", lang: "en" };

function fakeAi(output: unknown, seen: ProviderRequest[] = []): GenerateDeps {
  const fake: Provider = async (req) => {
    seen.push(req);
    return JSON.stringify(output);
  };
  return { env: enabledEnv, providers: { fake } };
}

const goodDraft = {
  subject: "Request to confirm a road sticker demand",
  body: `I was asked to pay N2,000 for a road sticker. The list says this is not allowed: "Road stickers (by state or non-state actors)". Source: ${SOURCE}. Please confirm, tell me the correct rate and where to pay, and what action will follow.\n[your name]\n[your phone number]`,
};

beforeEach(() => complaintLimiter.reset());
afterEach(() => vi.unstubAllEnvs());

describe("POST /api/complaint", () => {
  it("T15: with AI_DISABLED=true it returns 503 and the template still produces a draft", async () => {
    vi.stubEnv("AI_DISABLED", "true");
    const res = await POST(post(goodBody));
    expect(res.status).toBe(503);
    expect((await res.json()).error).toBe("ai_unavailable");

    const draft = buildComplaint({
      verdict,
      session,
      authority: getAuthority("A-OMBUD"),
      lang: "en",
    });
    expect(draft.body).toContain("[your name]");
    expect(draft.body).toContain(SOURCE);
  });

  it("returns a valid AI draft, with the A2 prompt filled for the language and facts as data", async () => {
    const seen: ProviderRequest[] = [];
    const res = await handleComplaint(post({ ...goodBody, lang: "yo" }), {
      ai: fakeAi(goodDraft, seen),
    });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual(goodDraft);
    expect(seen[0].system).toBe(A2_SYSTEM_TEMPLATE.replace("{en or yo}", "Yoruba"));
    expect(seen[0].user).toMatch(/<facts>\n[\s\S]*\n<\/facts>$/);
    // Yoruba rule name from the register, not from the client.
    expect(seen[0].user).toContain(verdict.rule!.name_yo);
  });

  it("takes the rule name from the register even if the client sends different text", async () => {
    const seen: ProviderRequest[] = [];
    const tampered = {
      ...verdict,
      rule: { ...verdict.rule!, name_en: "Approved by the governor" },
    };
    await handleComplaint(post({ ...goodBody, verdict: tampered }), {
      ai: fakeAi(goodDraft, seen),
    });
    expect(seen[0].user).not.toContain("Approved by the governor");
    expect(seen[0].user).toContain(verdict.rule!.name_en);
  });

  it("keeps only citation titles that are in the register (NOT_ON_LIST)", async () => {
    const other: Demand = { ...demand, demand_kind: "other" };
    const notOnList = evaluate(other, REGISTER);
    const seen: ProviderRequest[] = [];
    await handleComplaint(
      post({
        ...goodBody,
        session: { ...session, demand: other },
        verdict: { ...notOnList, citations: [...notOnList.citations, { title: "Fake Gazette" }] },
      }),
      { ai: fakeAi(goodDraft, seen) },
    );
    expect(seen[0].user).toContain(notOnList.citations[0].title);
    expect(seen[0].user).not.toContain("Fake Gazette");
  });

  it("rejects drafts that break the rules (503 so the client uses the template)", async () => {
    const bad = [
      { ...goodDraft, body: goodDraft.body.replace("[your name]", "Musa") },
      { ...goodDraft, body: goodDraft.body.replace("[your phone number]", "") },
      { ...goodDraft, body: `${goodDraft.body} Call 08031234567.` },
      { ...goodDraft, body: `${goodDraft.body} Email office@example.com` },
      { ...goodDraft, body: `${goodDraft.body} ${"word ".repeat(180)}` },
      { ...goodDraft, body: goodDraft.body.replace(SOURCE, "a news site") },
    ];
    for (const draft of bad) {
      const res = await handleComplaint(post(goodBody), { ai: fakeAi(draft) });
      expect(res.status).toBe(503);
      expect(await res.json()).toEqual({ error: "ai_unavailable", code: "invalid_draft" });
    }
  });

  it("rejects bad input with 400 and a large body with 413", async () => {
    const ai = fakeAi(goodDraft);
    for (const body of [
      "nope",
      {},
      { ...goodBody, lang: "fr" },
      { ...goodBody, authority_id: "A-NOPE" },
      { ...goodBody, verdict: { ...verdict, status: "LEGAL" } },
      { ...goodBody, verdict: { ...verdict, rule: { id: "X-FAKE" } } },
    ]) {
      expect((await handleComplaint(post(body), { ai })).status, JSON.stringify(body)).toBe(400);
    }
    const huge = { ...goodBody, padding: "x".repeat(20_000) };
    expect((await handleComplaint(post(huge), { ai })).status).toBe(413);
  });

  it("rate limits each IP", async () => {
    const limiter = createRateLimiter(1, 60_000);
    const ai = fakeAi(goodDraft);
    expect((await handleComplaint(post(goodBody), { ai, limiter })).status).toBe(200);
    expect((await handleComplaint(post(goodBody), { ai, limiter })).status).toBe(429);
  });
});
