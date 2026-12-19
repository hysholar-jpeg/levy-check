// /api/report: one-tap sending. The server re-runs the engine, builds the
// email itself and sends it with a fake sender (no network, no real key).
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buildPickDemand } from "@/lib/check-session";
import { evaluate, type Demand } from "@/lib/engine";
import { REGISTER, getAuthority } from "@/lib/engine/data";
import type { SendEmailInput } from "@/lib/providers/brevo";
import { SendError } from "@/lib/providers/brevo";
import { buildReportEmail } from "@/lib/report-email";
import {
  handleReport,
  isReportSendingAvailable,
  reportDayLimiter,
  reportHourLimiter,
  reportLimiter,
  type Sender,
} from "@/lib/server/report-handler";
import { createRateLimiter } from "@/lib/server/rate-limit";

vi.mock("next/server", () => ({ connection: async () => {} }));

const REF = /^LC-\d{6}-[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{4}$/;
const KEY = "xkeysib-test-secret-key";
const FROM = "sender@levycheck.example";
const INBOX = "reports-inbox@example.org";
const env = {
  REPORT_EMAIL_PROVIDER: "brevo",
  REPORT_EMAIL_API_KEY: KEY,
  REPORT_EMAIL_FROM: FROM,
  REPORT_EMAIL_TO: INBOX,
  REPORT_SEND_TO_OFFICES: "false",
};

// T04: road sticker, N2,000 -> PROHIBITED (B-STICK), Tax Ombud first.
const t04 = buildPickDemand({
  demand_kind: "road_sticker",
  amount_ngn: 2000,
});
// Daily market ticket at the register amount -> APPROVED.
const approved = buildPickDemand({
  demand_kind: "daily_market_ticket",
  amount_ngn: 200,
});

function body(over: Record<string, unknown> = {}) {
  return { demand: t04, date_iso: "2026-12-18", office_id: "A-OMBUD", ...over };
}

function post(value: unknown, headers: Record<string, string> = {}): Request {
  return new Request("http://localhost/api/report", {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: typeof value === "string" ? value : JSON.stringify(value),
  });
}

function fakeSender(sent: SendEmailInput[] = []): Sender {
  return async (input) => {
    sent.push(input);
    return { id: "fake-id" };
  };
}

beforeEach(() => {
  reportLimiter.reset();
  reportHourLimiter.reset();
  reportDayLimiter.reset();
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

describe("isReportSendingAvailable", () => {
  it("is true with provider brevo (any letter case), key, a sender email and an inbox", () => {
    expect(isReportSendingAvailable(env)).toBe(true);
    expect(isReportSendingAvailable({ ...env, REPORT_EMAIL_PROVIDER: " Brevo " })).toBe(true);
    expect(isReportSendingAvailable({ ...env, REPORT_EMAIL_PROVIDER: "BREVO" })).toBe(true);
  });

  it("is false when any part is missing or wrong", () => {
    expect(isReportSendingAvailable({})).toBe(false);
    expect(isReportSendingAvailable({ ...env, REPORT_EMAIL_PROVIDER: "" })).toBe(false);
    expect(isReportSendingAvailable({ ...env, REPORT_EMAIL_PROVIDER: "smtp" })).toBe(false);
    expect(isReportSendingAvailable({ ...env, REPORT_EMAIL_PROVIDER: "sendgrid" })).toBe(false);
    expect(isReportSendingAvailable({ ...env, REPORT_EMAIL_API_KEY: "" })).toBe(false);
    expect(isReportSendingAvailable({ ...env, REPORT_EMAIL_FROM: " " })).toBe(false);
    // The sender is a plain email address (the sender verified in Brevo).
    expect(isReportSendingAvailable({ ...env, REPORT_EMAIL_FROM: "not-an-email" })).toBe(false);
    expect(isReportSendingAvailable({ ...env, REPORT_EMAIL_FROM: `Levy Check <${FROM}>` })).toBe(false);
    expect(isReportSendingAvailable({ ...env, REPORT_EMAIL_FROM: ` ${FROM} ` })).toBe(true);
    expect(isReportSendingAvailable({ ...env, REPORT_EMAIL_TO: undefined })).toBe(false);
    expect(isReportSendingAvailable({ ...env, REPORT_EMAIL_TO: "not-an-email" })).toBe(false);
  });

  it("is false with offices switched on but no inbox (the inbox gets a copy of every report)", () => {
    expect(
      isReportSendingAvailable({ ...env, REPORT_EMAIL_TO: "", REPORT_SEND_TO_OFFICES: "true" }),
    ).toBe(false);
  });
});

describe("GET /api/report", () => {
  it("says false with no email settings, with no-store", async () => {
    for (const name of Object.keys(env)) vi.stubEnv(name, "");
    const { GET } = await import("@/app/api/report/route");
    const res = await GET();
    expect(await res.json()).toEqual({ available: false });
    expect(res.headers.get("cache-control")).toBe("no-store");
  });

  it("says true when sending is set up, and never leaks the key or addresses", async () => {
    for (const [name, value] of Object.entries(env)) vi.stubEnv(name, value);
    const { GET } = await import("@/app/api/report/route");
    const res = await GET();
    const text = await res.text();
    expect(JSON.parse(text)).toEqual({ available: true });
    expect(res.headers.get("cache-control")).toBe("no-store");
    for (const secret of [KEY, INBOX, FROM, "brevo"]) {
      expect(text).not.toContain(secret);
    }
  });
});

describe("POST /api/report", () => {
  it("200: sends exactly the buildReportEmail text to REPORT_EMAIL_TO", async () => {
    const sent: SendEmailInput[] = [];
    const res = await handleReport(post(body()), { env, sender: fakeSender(sent) });
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    const json = await res.json();
    expect(json).toEqual({
      sent: true,
      to: "inbox",
      authority_id: "A-OMBUD",
      ref: expect.stringMatching(REF),
    });

    // The browser preview calls buildReportEmail with the same inputs, but
    // without the reference number, which only the server makes.
    const inputs = {
      verdict: evaluate(t04, REGISTER),
      session: { demand: t04, date_iso: "2026-12-18" },
      authority: getAuthority("A-OMBUD"),
    };
    const expected = buildReportEmail({ ...inputs, ref: json.ref });
    const preview = buildReportEmail(inputs);
    expect(expected.subject).toBe(`[${json.ref}] ${preview.subject}`);
    expect(expected.text).toBe(`${preview.text}\n\nReference: ${json.ref}`);
    expect(sent).toHaveLength(1);
    expect(sent[0]).toEqual({
      apiKey: KEY,
      from: FROM,
      to: INBOX,
      subject: expected.subject,
      text: expected.text,
    });
    expect(sent[0].text).toContain("B-STICK");
    // Sent to the reports desk itself: no reply-to.
    expect(sent[0]).not.toHaveProperty("replyTo");
    // The answer to the browser never carries the key or an address.
    const text = JSON.stringify(json);
    expect(text).not.toContain(KEY);
    expect(text).not.toContain(INBOX);
  });

  it("to an office: the office's confirmed email from the data, with a copy and reply-to to REPORT_EMAIL_TO", async () => {
    // The bundled data, sample amounts and all: the Tax Ombud's email is confirmed.
    const sent: SendEmailInput[] = [];
    const res = await handleReport(post(body()), {
      env: { ...env, REPORT_SEND_TO_OFFICES: "true" },
      sender: fakeSender(sent),
    });
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json).toEqual({
      sent: true,
      to: "office",
      authority_id: "A-OMBUD",
      ref: expect.stringMatching(REF),
    });
    expect(sent).toHaveLength(1);
    expect(sent[0].to).toBe("contactus@taxombud.gov.ng");
    expect(sent[0].replyTo).toBe(INBOX);
    expect(sent[0].bcc).toBe(INBOX);
    expect(sent[0].from).toBe(FROM);
    expect(sent[0].text.startsWith(`To: ${getAuthority("A-OMBUD").name_en}`)).toBe(true);
    expect(sent[0].subject.startsWith(`[${json.ref}] `)).toBe(true);
    expect(sent[0].text.endsWith(`\nReference: ${json.ref}`)).toBe(true);
    const answer = JSON.stringify(json);
    expect(answer).not.toContain(INBOX);
    expect(answer).not.toContain("taxombud");

    // Offices switched off: the inbox only, no reply-to and no copy.
    const inbox: SendEmailInput[] = [];
    await handleReport(post(body()), { env, sender: fakeSender(inbox) });
    expect(inbox[0].to).toBe(INBOX);
    expect(inbox[0]).not.toHaveProperty("replyTo");
    expect(inbox[0]).not.toHaveProperty("bcc");
  });

  it("sends to the first office on the route with a confirmed email, and addresses the email to it", async () => {
    const officesOn = { ...env, REPORT_SEND_TO_OFFICES: "true" };
    const cases: [Demand, string | undefined, string, string][] = [
      // Police has no email: the Tax Ombud gets it.
      [t04, "A-POLICE", "A-OMBUD", "contactus@taxombud.gov.ng"],
      // KW-IRS is only "for information" on the T04 route: the Tax Ombud.
      [t04, "A-KWIRS", "A-OMBUD", "contactus@taxombud.gov.ng"],
      // Checkpoint levy: Tax Ombud first.
      [buildPickDemand({ demand_kind: "checkpoint_levy", amount_ngn: 500 }), undefined, "A-OMBUD", "contactus@taxombud.gov.ng"],
      // Different amount, nobody named: KW-IRS only "if named on the ticket", so the Tax Ombud.
      [buildPickDemand({ demand_kind: "daily_market_ticket", amount_ngn: 500 }), "A-KWIRS", "A-OMBUD", "contactus@taxombud.gov.ng"],
      // Association pit: KW-IRS, no condition.
      [buildPickDemand({ demand_kind: "association_pit", amount_ngn: 1000 }), undefined, "A-KWIRS", "helpdesk@kw-irs.com"],
    ];
    for (const [i, [demand, officeId, expectedId, expectedEmail]] of cases.entries()) {
      const sent: SendEmailInput[] = [];
      const res = await handleReport(
        post(body({ demand, office_id: officeId }), { "x-forwarded-for": `198.51.100.${i + 1}` }),
        { env: officesOn, sender: fakeSender(sent) },
      );
      const json = await res.json();
      expect(json.authority_id, `${demand.demand_kind} ${officeId}`).toBe(expectedId);
      expect(sent[0].to).toBe(expectedEmail);
      expect(sent[0].text.startsWith(`To: ${getAuthority(expectedId as "A-OMBUD").name_en}`)).toBe(true);
    }
  });

  it("a Local Government officer's demand goes to the reports desk even with offices on (no LG email, no skipping to the Ombud)", async () => {
    const lgDemand: Demand = {
      ...buildPickDemand({ demand_kind: "daily_market_ticket", amount_ngn: 500 }),
      collector_type: "lg_official",
      source: "text",
    };
    for (const mode of ["true", "false"]) {
      const sent: SendEmailInput[] = [];
      const res = await handleReport(
        post(body({ demand: lgDemand, office_id: undefined }), { "x-forwarded-for": `192.0.2.${mode === "true" ? 1 : 2}` }),
        { env: { ...env, REPORT_SEND_TO_OFFICES: mode }, sender: fakeSender(sent) },
      );
      const json = await res.json();
      expect(json.to, mode).toBe("inbox");
      expect(json.authority_id, mode).toBe("A-LG");
      expect(sent[0].to).toBe(INBOX);
      expect(sent[0].text.startsWith(`To: ${getAuthority("A-LG").name_en}`)).toBe(true);
    }
  });

  it("a sample-amount report says so in the email it sends", async () => {
    const sent: SendEmailInput[] = [];
    await handleReport(
      post(body({ demand: buildPickDemand({ demand_kind: "daily_market_ticket", amount_ngn: 500 }), office_id: undefined })),
      { env: { ...env, REPORT_SEND_TO_OFFICES: "true" }, sender: fakeSender(sent) },
    );
    expect(sent[0].to).toBe("contactus@taxombud.gov.ng");
    expect(sent[0].text).toContain("sample");
    expect(sent[0].text).toContain("not the official schedule");
  });

  it("gives every sent report a reference number with the UTC send date, in the subject and the body", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    // 23:30 UTC on 19 December is already 20 December in Lagos: the ref uses UTC.
    vi.setSystemTime(new Date("2026-12-19T23:30:00Z"));
    const sent: SendEmailInput[] = [];
    const refs = new Set<string>();
    for (let i = 0; i < 3; i++) {
      const res = await handleReport(post(body(), { "x-forwarded-for": `203.0.113.${i + 1}` }), {
        env,
        sender: fakeSender(sent),
      });
      expect(res.status).toBe(200);
      const { ref } = await res.json();
      expect(ref).toMatch(REF);
      expect(ref.slice(0, 10)).toBe("LC-261219-");
      expect(sent[i].subject.startsWith(`[${ref}] `)).toBe(true);
      expect(sent[i].text.split("\n").at(-1)).toBe(`Reference: ${ref}`);
      // Once in the subject and once in the body.
      expect(sent[i].subject.split(ref)).toHaveLength(2);
      expect(sent[i].text.split(ref)).toHaveLength(2);
      refs.add(ref);
    }
    expect(refs.size).toBe(3);
  });

  it("makes the reference with the send time, and no reference when nothing is sent", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-19T08:00:00Z"));
    const makeRef = vi.fn(() => "LC-261219-4F7K");
    const res = await handleReport(post(body()), { env, sender: fakeSender(), makeRef });
    expect(await res.json()).toEqual({
      sent: true,
      to: "inbox",
      authority_id: "A-OMBUD",
      ref: "LC-261219-4F7K",
    });
    expect(makeRef).toHaveBeenCalledTimes(1);
    expect(makeRef.mock.calls[0]).toEqual([new Date("2026-12-19T08:00:00Z")]);

    const failing: Sender = async () => {
      throw new SendError("provider_error");
    };
    const failed = await handleReport(post(body()), { env, sender: failing, makeRef });
    expect(failed.status).toBe(502);
    expect(JSON.stringify(await failed.json())).not.toContain("LC-");
    const refused = await handleReport(post(body({ demand: approved })), { env, sender: fakeSender(), makeRef });
    expect(JSON.stringify(await refused.json())).not.toContain("LC-");
  });

  it("addresses the chosen office when a report can go straight to it, else the first office that can", async () => {
    const sent: SendEmailInput[] = [];
    const pit = buildPickDemand({ demand_kind: "association_pit", amount_ngn: 1000 });
    const ombud = await handleReport(post(body({ demand: pit, office_id: "A-OMBUD" })), {
      env,
      sender: fakeSender(sent),
    });
    expect((await ombud.json()).authority_id).toBe("A-OMBUD");
    expect(sent[0].text).toContain(getAuthority("A-OMBUD").name_en);

    // KW-IRS is only "for information" for a road sticker.
    const kwirs = await handleReport(post(body({ office_id: "A-KWIRS" })), {
      env,
      sender: fakeSender(sent),
    });
    expect((await kwirs.json()).authority_id).toBe("A-OMBUD");

    const notRouted = await handleReport(post(body({ office_id: "A-LG" })), {
      env,
      sender: fakeSender(sent),
    });
    expect((await notRouted.json()).authority_id).toBe("A-OMBUD");

    // A fourth send from another phone (the limit is 3 per phone).
    const none = await handleReport(post(body({ office_id: undefined }), { "x-forwarded-for": "203.0.113.99" }), {
      env,
      sender: fakeSender(sent),
    });
    expect((await none.json()).authority_id).toBe("A-OMBUD");
  });

  it("ignores a verdict, text or recipient sent by the client", async () => {
    const sent: SendEmailInput[] = [];
    const res = await handleReport(
      post(
        body({
          verdict: { status: "APPROVED" },
          text: "Pay me now",
          subject: "Hi",
          to: "attacker@example.com",
          demand: { ...t04, status: "APPROVED", extra: "x" },
        }),
      ),
      { env, sender: fakeSender(sent) },
    );
    expect(res.status).toBe(200);
    expect(sent[0].to).toBe(INBOX);
    expect(sent[0].text).not.toContain("Pay me now");
    expect(sent[0].subject).not.toBe("Hi");
  });

  it("ignores a typed demand name completely: no free text reaches the email", async () => {
    const typed = [
      "Call (0803) 123 4567",
      "Mr Bello the collector is a thief",
      "evil.com/pay",
      "\nInjected line",
    ];
    // A fixed reference number, so the emails can be compared whole.
    const makeRef = () => "LC-261218-AAAA";
    const plain: SendEmailInput[] = [];
    await handleReport(post(body()), {
      env,
      sender: fakeSender(plain),
      limiter: createRateLimiter(99, 60_000),
      makeRef,
    });

    for (const demand_name of [...typed, typed.join(" "), 5, null, "a".repeat(500)]) {
      const sent: SendEmailInput[] = [];
      const res = await handleReport(post(body({ demand_name })), {
        env,
        sender: fakeSender(sent),
        limiter: createRateLimiter(99, 60_000),
        makeRef,
      });
      expect(res.status, String(demand_name)).toBe(200);
      expect(sent).toHaveLength(1);
      expect(sent[0].subject).toBe(plain[0].subject);
      expect(sent[0].text).toBe(plain[0].text);
      for (const part of [sent[0].subject, sent[0].text]) {
        for (const bad of ["0803", "123 4567", "Bello", "thief", "evil.com", "Injected"]) {
          expect(part).not.toContain(bad);
        }
      }
    }
  });

  it("413 for a body over 4 KB", async () => {
    const sender = vi.fn(fakeSender());
    const res = await handleReport(post(body({ pad: "a".repeat(5000) })), { env, sender });
    expect(res.status).toBe(413);
    expect(sender).not.toHaveBeenCalled();
  });

  it("400 for an invalid body or demand", async () => {
    const sender = vi.fn(fakeSender());
    const bad: unknown[] = [
      "not json",
      null,
      [],
      {},
      body({ demand: null }),
      body({ demand: { ...t04, demand_kind: "bribe" } }),
      body({ demand: { ...t04, amount_ngn: -5 } }),
      body({ demand: { ...t04, amount_ngn: "2000" } }),
      body({ demand: { ...t04, source: "ai" } }),
      body({ demand: { ...t04, confidence: 2 } }),
      body({ demand: { ...t04, missing_fields: ["name"] } }),
      body({ demand: { ...t04, collector_type: "police" } }),
      body({ date_iso: "18/12/2026" }),
      body({ date_iso: "2026-02-30" }),
      body({ date_iso: "2026-12-18T10:00:00Z" }),
      body({ date_iso: undefined }),
      body({ office_id: "A-NOPE" }),
    ];
    for (const value of bad) {
      const res = await handleReport(post(value), { env, sender });
      expect(res.status, JSON.stringify(value)).toBe(400);
    }
    expect(sender).not.toHaveBeenCalled();
  });

  it("400 not_reportable for an APPROVED demand, even if the client claims otherwise", async () => {
    expect(evaluate(approved, REGISTER).status).toBe("APPROVED");
    const sender = vi.fn(fakeSender());
    const res = await handleReport(
      post(body({ demand: approved, verdict: { status: "PROHIBITED" }, status: "PROHIBITED" })),
      { env, sender },
    );
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "not_reportable" });
    expect(sender).not.toHaveBeenCalled();
  });

  it("400 not_reportable for an UNSURE demand", async () => {
    const unsure: Demand = { ...t04, demand_kind: null };
    const res = await handleReport(post(body({ demand: unsure })), { env, sender: fakeSender() });
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "not_reportable" });
  });

  it("503 not_configured when sending is not set up", async () => {
    const sender = vi.fn(fakeSender());
    for (const partial of [
      {},
      { ...env, REPORT_EMAIL_PROVIDER: "" },
      { ...env, REPORT_EMAIL_API_KEY: "" },
      { ...env, REPORT_EMAIL_PROVIDER: "smtp" },
      { ...env, REPORT_EMAIL_FROM: "" },
      { ...env, REPORT_EMAIL_FROM: "Levy Check" },
      { ...env, REPORT_EMAIL_TO: "" },
      { ...env, REPORT_EMAIL_TO: "not-an-email" },
      { ...env, REPORT_EMAIL_TO: "", REPORT_SEND_TO_OFFICES: "true" },
    ]) {
      const res = await handleReport(post(body()), { env: partial, sender });
      expect(res.status).toBe(503);
      expect(await res.json()).toEqual({ error: "not_configured" });
    }
    expect(sender).not.toHaveBeenCalled();
  });

  it("429 busy after 3 sends from the same IP", async () => {
    const limiter = createRateLimiter(3, 10 * 60_000);
    const ip = { "x-forwarded-for": "203.0.113.7, 10.0.0.1" };
    const deps = { env, sender: fakeSender(), limiter };
    for (let i = 0; i < 3; i++) {
      expect((await handleReport(post(body(), ip), deps)).status).toBe(200);
    }
    const res = await handleReport(post(body(), ip), deps);
    expect(res.status).toBe(429);
    expect(await res.json()).toEqual({ error: "busy", scope: "phone" });
    const other = { "x-forwarded-for": "198.51.100.2" };
    expect((await handleReport(post(body(), other), deps)).status).toBe(200);
  });

  it("the default limit is 3 sends per 10 minutes", async () => {
    const ip = { "x-real-ip": "192.0.2.9" };
    for (let i = 0; i < 3; i++) {
      expect((await handleReport(post(body(), ip), { env, sender: fakeSender() })).status).toBe(200);
    }
    expect((await handleReport(post(body(), ip), { env, sender: fakeSender() })).status).toBe(429);
    expect(reportLimiter.take("192.0.2.9", Date.now() + 10 * 60_000)).toBe(true);
  });

  it("429 busy after 20 sends in one hour from all phones together, before calling the provider", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-18T08:00:00Z"));
    const sent: SendEmailInput[] = [];
    const deps = { env, sender: fakeSender(sent) };
    for (let i = 0; i < 20; i++) {
      const ip = { "x-forwarded-for": `203.0.113.${i + 1}` };
      expect((await handleReport(post(body(), ip), deps)).status, `send ${i + 1}`).toBe(200);
    }
    // A phone that has sent nothing yet is still refused: the limit is for all phones.
    const fresh = { "x-forwarded-for": "198.51.100.77" };
    const res = await handleReport(post(body(), fresh), deps);
    expect(res.status).toBe(429);
    expect(await res.json()).toEqual({ error: "busy", scope: "all" });
    expect(sent).toHaveLength(20);

    // An hour later sending works again, and the refused phone still has its own 3 sends.
    vi.setSystemTime(new Date("2026-12-18T09:00:00Z"));
    for (let i = 0; i < 3; i++) {
      expect((await handleReport(post(body(), fresh), deps)).status).toBe(200);
    }
    expect((await handleReport(post(body(), fresh), deps)).status).toBe(429);
    expect(sent).toHaveLength(23);
  });

  it("429 busy after 100 sends in 24 hours from all phones together", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const start = new Date("2026-12-18T00:00:00Z").getTime();
    const hour = 60 * 60_000;
    const sent: SendEmailInput[] = [];
    const deps = { env, sender: fakeSender(sent) };
    let n = 0;
    // 20 an hour (the hourly limit) for 5 hours = 100.
    for (let h = 0; h < 5; h++) {
      vi.setSystemTime(start + h * hour);
      for (let i = 0; i < 20; i++) {
        n++;
        const ip = { "x-forwarded-for": `10.0.${h}.${i + 1}` };
        expect((await handleReport(post(body(), ip), deps)).status, `send ${n}`).toBe(200);
      }
    }
    expect(sent).toHaveLength(100);

    // Hour 6: the hourly limit is fresh, but the daily one is used up.
    vi.setSystemTime(start + 6 * hour);
    const res = await handleReport(post(body(), { "x-forwarded-for": "192.0.2.200" }), deps);
    expect(res.status).toBe(429);
    expect(await res.json()).toEqual({ error: "busy", scope: "all" });
    vi.setSystemTime(start + 23 * hour);
    expect((await handleReport(post(body(), { "x-forwarded-for": "192.0.2.201" }), deps)).status).toBe(429);
    expect(sent).toHaveLength(100);

    // 24 hours after the first send, sending works again.
    vi.setSystemTime(start + 24 * hour);
    expect((await handleReport(post(body(), { "x-forwarded-for": "192.0.2.202" }), deps)).status).toBe(200);
    expect(sent).toHaveLength(101);
  });

  it("the global limits are 20 per hour and 100 per 24 hours", () => {
    const now = Date.now();
    for (let i = 0; i < 20; i++) expect(reportHourLimiter.take("all", now)).toBe(true);
    expect(reportHourLimiter.take("all", now)).toBe(false);
    expect(reportHourLimiter.take("all", now + 60 * 60_000)).toBe(true);
    for (let i = 0; i < 100; i++) expect(reportDayLimiter.take("all", now)).toBe(true);
    expect(reportDayLimiter.take("all", now + 23 * 60 * 60_000)).toBe(false);
    expect(reportDayLimiter.take("all", now + 24 * 60 * 60_000)).toBe(true);
  });

  it("502 send_failed when the provider fails, with nothing leaked", async () => {
    for (const error of [new SendError("timeout"), new SendError("provider_error"), new Error(KEY)]) {
      const sender: Sender = async () => {
        throw error;
      };
      const res = await handleReport(post(body()), { env, sender, limiter: createRateLimiter(9, 1) });
      expect(res.status).toBe(502);
      const text = await res.text();
      expect(JSON.parse(text)).toEqual({ error: "send_failed" });
      expect(text).not.toContain(KEY);
    }
  });

  it("never logs the demand, text, IP or addresses", async () => {
    const spies = (["log", "info", "warn", "error", "debug"] as const).map((m) =>
      vi.spyOn(console, m).mockImplementation(() => {}),
    );
    const failing: Sender = async () => {
      throw new SendError("provider_error");
    };
    await handleReport(post(body(), { "x-forwarded-for": "203.0.113.50" }), { env, sender: fakeSender() });
    await handleReport(post(body(), { "x-forwarded-for": "203.0.113.51" }), { env, sender: failing });
    await handleReport(post("bad"), { env, sender: fakeSender() });
    for (const spy of spies) {
      expect(spy).not.toHaveBeenCalled();
      spy.mockRestore();
    }
  });
});
