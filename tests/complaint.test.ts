// Template drafts (BRIEF 7 A2 fallback) and T16 draft quality.
import { describe, expect, it } from "vitest";
import { evaluate, type Demand } from "@/lib/engine";
import { REGISTER, getAuthority } from "@/lib/engine/data";
import {
  MAX_DRAFT_WORDS,
  NAME_PLACEHOLDER,
  PHONE_PLACEHOLDER,
  buildComplaint,
  buildEscalation,
  type ComplaintSession,
} from "@/lib/complaint";
import type { Language } from "@/lib/i18n";
import { countWords, looksLikeContact } from "@/lib/text";

function demand(d: Partial<Demand>): Demand {
  return {
    demand_kind: null,
    amount_ngn: null,
    frequency: null,
    collector_type: null,
    place_type: null,
    receipt: null,
    lga: null,
    source: "pick",
    confidence: 1,
    missing_fields: [],
    ...d,
  };
}

// T04: keke rider, road sticker, union leaders, N2,000.
const t04Demand = demand({
  demand_kind: "road_sticker",
  collector_type: "union_association",
  amount_ngn: 2000,
  frequency: "once",
  place_type: "road_junction",
  receipt: "no",
  lga: "Ilorin West",
});
const t04Verdict = evaluate(t04Demand, REGISTER);
const t04Session: ComplaintSession = {
  trade: "rider",
  demand_name: null,
  date_iso: "2026-12-18",
  demand: t04Demand,
};
const firstOffice = getAuthority(t04Verdict.authorities[0].id);
const LANGS: Language[] = ["en", "yo"];

/** Every check T16 asks for. */
function expectSafeDraft(text: string) {
  expect(countWords(text)).toBeLessThan(MAX_DRAFT_WORDS);
  expect(text).toContain(NAME_PLACEHOLDER);
  expect(text).toContain(PHONE_PLACEHOLDER);
  expect(looksLikeContact(text)).toBe(false);
  expect(text).not.toContain("@");
  expect(text).not.toMatch(/http/i);
  expect(text).not.toMatch(/undefined|null|NaN|\{\w+\}/);
}

describe("T16: drafts for the T04 verdict", () => {
  it("T04 is PROHIBITED under B-STICK, sent first to the Tax Ombud", () => {
    expect(t04Verdict.status).toBe("PROHIBITED");
    expect(t04Verdict.rule?.id).toBe("B-STICK");
    expect(firstOffice.id).toBe("A-OMBUD");
  });

  for (const lang of LANGS) {
    it(`${lang}: under 180 words, cites B-STICK and its source, placeholders kept, no contacts`, () => {
      const draft = buildComplaint({
        verdict: t04Verdict,
        session: t04Session,
        authority: firstOffice,
        lang,
      });
      const all = `${draft.subject}\n${draft.body}`;
      expectSafeDraft(all);
      const rule = REGISTER.rules.find((r) => r.id === "B-STICK")!;
      expect(draft.body).toContain(lang === "yo" ? rule.name_yo : rule.name_en);
      expect(draft.body).toContain(rule.source_title);
      expect(draft.body).toContain(lang === "yo" ? "Ìlànà B-STICK" : "Rule B-STICK");
      expect(draft.body).toContain(REGISTER.version);
      expect(draft.body).toContain(lang === "yo" ? firstOffice.name_yo : firstOffice.name_en);
      expect(draft.body).toContain("2,000");
      expect(draft.body).toContain("2026-12-18");
    });

    it(`${lang}: escalation to the Tax Ombud names the first complaint date`, () => {
      const kwirs = getAuthority("A-KWIRS");
      const draft = buildEscalation({
        verdict: t04Verdict,
        session: t04Session,
        authority: kwirs,
        lang,
        first_complaint_date: "2026-12-19T10:00:00.000Z",
      });
      const ombud = getAuthority("A-OMBUD");
      expectSafeDraft(`${draft.subject}\n${draft.body}`);
      expect(draft.body).toContain(lang === "yo" ? ombud.name_yo : ombud.name_en);
      expect(draft.body).toContain(lang === "yo" ? kwirs.name_yo : kwirs.name_en);
      expect(draft.body).toContain("2026-12-19");
    });
  }

  it("the English draft reads as expected", () => {
    const draft = buildComplaint({
      verdict: t04Verdict,
      session: t04Session,
      authority: firstOffice,
      lang: "en",
    });
    expect(draft.subject).toBe(
      "Request to confirm a levy demand: Road stickers (by state or non-state actors), a road junction, 2026-12-18",
    );
    expect(draft.body).toContain("I am a keke or okada rider.");
    expect(draft.body).toContain("- Amount: N2,000 (one time)");
    expect(draft.body).toContain("- Asked by: union, association, park or market leaders");
    expect(draft.body).toContain("- Receipt given: no");
  });
});

describe("template with few facts", () => {
  it("leaves out unknown facts without 'undefined' or 'null' (NOT_ON_LIST, nothing known)", () => {
    const d = demand({ demand_kind: "other" });
    const verdict = evaluate(d, REGISTER);
    expect(verdict.status).toBe("NOT_ON_LIST");
    for (const lang of LANGS) {
      const draft = buildComplaint({
        verdict,
        session: { trade: null, demand_name: null, date_iso: "", demand: d },
        authority: getAuthority("A-OMBUD"),
        lang,
      });
      expectSafeDraft(`${draft.subject}\n${draft.body}`);
      // NOT_ON_LIST cites the sources of the list it checked.
      expect(draft.body).toContain(verdict.citations[0].title);
      expect(draft.body).not.toContain("- Amount");
    }
  });

  it("removes contact details from a typed demand name and ignores unknown trades and LGAs", () => {
    const d = demand({ demand_kind: "other", lga: "Somewhere 08012345678" });
    const draft = buildComplaint({
      verdict: evaluate(d, REGISTER),
      session: {
        trade: "Mr Bello's shop",
        demand_name: "Security levy, call 0803 123 4567 or pay@example.com",
        date_iso: "2026-12-18",
        demand: d,
      },
      authority: getAuthority("A-OMBUD"),
      lang: "en",
    });
    expectSafeDraft(`${draft.subject}\n${draft.body}`);
    expect(draft.body).not.toContain("Bello");
    expect(draft.body).not.toContain("Somewhere");
    expect(draft.body).toContain('"Security levy, call or"');
  });

  it("says a photo can be provided only when the demand came from a photo", () => {
    const base = { verdict: t04Verdict, authority: firstOffice, lang: "en" as const };
    const fromPick = buildComplaint({ ...base, session: t04Session });
    const fromPhoto = buildComplaint({
      ...base,
      session: { ...t04Session, demand: { ...t04Demand, source: "photo" } },
    });
    expect(fromPick.body).not.toContain("photo of the ticket");
    expect(fromPhoto.body).toContain("I can provide a photo of the ticket.");
  });
});
