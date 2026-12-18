// One-tap report email (lib/report-email.ts): the text the server sends and
// the browser previews, and who it goes to.
import { describe, expect, it } from "vitest";
import { NAME_PLACEHOLDER, PHONE_PLACEHOLDER, buildComplaint } from "@/lib/complaint";
import { evaluate, type Demand } from "@/lib/engine";
import { AUTHORITIES, REGISTER, getAuthority } from "@/lib/engine/data";
import type { Authority, Register } from "@/lib/engine/schema";
import en from "@/lib/i18n/en.json";
import yo from "@/lib/i18n/yo.json";
import {
  REPORT_SEPARATOR,
  buildReportDrafts,
  buildReportEmail,
  chooseRecipient,
  cleanDemandName,
  isReportable,
  registerIsSample,
  reportRequestBody,
} from "@/lib/report-email";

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

// T04: road sticker, union leaders, N2,000.
const t04Demand = demand({
  demand_kind: "road_sticker",
  collector_type: "union_association",
  amount_ngn: 2000,
});
const t04Verdict = evaluate(t04Demand, REGISTER);
const t04Session = { demand: t04Demand, demand_name: null, date_iso: "2026-12-18" };
const ombud = getAuthority("A-OMBUD");
const BSTICK = REGISTER.rules.find((r) => r.id === "B-STICK")!;

describe("buildReportEmail", () => {
  const email = buildReportEmail({ verdict: t04Verdict, session: t04Session, authority: ombud });

  it("has no [your name] or [your phone number] placeholders", () => {
    expect(email.text).not.toContain(NAME_PLACEHOLDER);
    expect(email.text).not.toContain(PHONE_PLACEHOLDER);
    expect(email.subject).not.toContain("[");
  });

  it("says in English and in Yoruba that it was sent anonymously", () => {
    expect(email.text).toContain(en["complaint.anonymous"]);
    expect(email.text).toContain(yo["complaint.anonymous"]);
    expect(en["complaint.anonymous"]).toBe(
      "Sent anonymously through Levy Check. Levy Check does not collect the sender's name or phone number.",
    );
  });

  it("is the English body, a ---- line, then the Yoruba body", () => {
    const drafts = buildReportDrafts({ verdict: t04Verdict, session: t04Session, authority: ombud });
    expect(email.text).toBe(`${drafts.en.body}\n\n${REPORT_SEPARATOR}\n\n${drafts.yo.body}`);
    expect(REPORT_SEPARATOR).toBe("----");
    expect(email.subject).toBe(drafts.en.subject);

    // The template with the placeholder lines swapped for the anonymous line.
    for (const lang of ["en", "yo"] as const) {
      const template = buildComplaint({
        verdict: t04Verdict,
        session: { ...t04Session, trade: null },
        authority: ombud,
        lang,
      });
      const anon = lang === "en" ? en["complaint.anonymous"] : yo["complaint.anonymous"];
      expect(drafts[lang].body).toBe(
        template.body.replace(`${NAME_PLACEHOLDER}\n${PHONE_PLACEHOLDER}`, anon),
      );
    }
  });

  it("cites B-STICK and its source for the T04 demand, in both languages", () => {
    expect(email.text).toContain("Rule B-STICK");
    expect(email.text).toContain("Ìlànà B-STICK");
    expect(email.text.split(BSTICK.source_title).length - 1).toBe(2);
    expect(email.text).toContain(ombud.name_en);
    expect(email.text).toContain(ombud.name_yo);
    expect(email.text).toContain("2,000");
  });

  it("never includes the trade, even when the session has one", () => {
    const withTrade = buildReportEmail({
      verdict: t04Verdict,
      session: { ...t04Session, trade: "rider" } as typeof t04Session,
      authority: ombud,
    });
    expect(withTrade).toEqual(email);
    expect(withTrade.text).not.toContain("rider");
  });

  it("has no line breaks in the subject, even if the demand name has them, and caps it at 200", () => {
    const named = buildReportEmail({
      verdict: t04Verdict,
      session: { ...t04Session, demand_name: "security\r\nlevy\nfor\rroad" },
      authority: ombud,
    });
    expect(named.subject).not.toMatch(/[\r\n]/);
    expect(named.subject).toContain("security");

    const long = buildReportEmail({
      verdict: t04Verdict,
      session: { ...t04Session, demand_name: "x\n".repeat(200) },
      authority: ombud,
    });
    expect(long.subject).not.toMatch(/[\r\n]/);
    expect(long.subject.length).toBeLessThanOrEqual(200);
  });

  it("drops emails, links and phone numbers typed into the demand name", () => {
    const named = buildReportEmail({
      verdict: t04Verdict,
      session: { ...t04Session, demand_name: "levy call 08012345678 or a@b.com www.x.ng" },
      authority: ombud,
    });
    expect(named.text).not.toContain("08012345678");
    expect(named.text).not.toContain("a@b.com");
    expect(named.text).not.toContain("www.");
  });
});

describe("reportRequestBody and cleanDemandName", () => {
  it("sends only the demand, a cleaned name, the date and the office", () => {
    const body = reportRequestBody(
      { ...t04Session, demand_name: "  road sticker 08012345678 " },
      "A-OMBUD",
    );
    expect(body).toEqual({
      demand: t04Demand,
      demand_name: "road sticker",
      date_iso: "2026-12-18",
      office_id: "A-OMBUD",
    });
    expect(Object.keys(body).sort()).toEqual(["date_iso", "demand", "demand_name", "office_id"]);
  });

  it("caps the name at 80 characters and turns an empty name into null", () => {
    expect(cleanDemandName("a".repeat(100))).toBe("a".repeat(80));
    expect(cleanDemandName("   ")).toBeNull();
    expect(cleanDemandName("www.example.com")).toBeNull();
    expect(cleanDemandName(null)).toBeNull();
  });
});

describe("isReportable", () => {
  it("is true only for AMOUNT_DIFFERS, NOT_ON_LIST and PROHIBITED", () => {
    expect(isReportable("AMOUNT_DIFFERS")).toBe(true);
    expect(isReportable("NOT_ON_LIST")).toBe(true);
    expect(isReportable("PROHIBITED")).toBe(true);
    expect(isReportable("APPROVED")).toBe(false);
    expect(isReportable("APPROVED_RATE_UNKNOWN")).toBe(false);
    expect(isReportable("UNSURE")).toBe(false);
  });
});

/** The register with no sample markers, for the "office" branch. */
const realRegister: Register = {
  ...REGISTER,
  version: "1.0.0",
  rules: REGISTER.rules.map((r) => ({ ...r, is_sample: false })),
};

/** An office whose email is confirmed (verify: false) with a source. */
function verifiedOffice(over: Partial<Authority["contacts"]["email"]> = {}): Authority {
  return {
    ...getAuthority("A-KWIRS"),
    contacts: {
      ...getAuthority("A-KWIRS").contacts,
      email: { value: "office@example.gov.ng", verify: false, source: "Official site", ...over },
    },
  };
}

const INBOX = "reports@example.org";

describe("registerIsSample", () => {
  it("is true for the bundled register (sample version and sample rules)", () => {
    expect(registerIsSample(REGISTER)).toBe(true);
  });

  it("is true when the version says sample, even if no rule is", () => {
    expect(registerIsSample({ ...realRegister, version: "0.2.0-SAMPLE" })).toBe(true);
  });

  it("is true when any rule is a sample, even if the version is not", () => {
    const rules = realRegister.rules.map((r, i) => (i === 0 ? { ...r, is_sample: true } : r));
    expect(registerIsSample({ ...realRegister, rules })).toBe(true);
  });

  it("is false when neither the version nor any rule is a sample", () => {
    expect(registerIsSample(realRegister)).toBe(false);
  });
});

describe("chooseRecipient", () => {
  const officesOn = { REPORT_SEND_TO_OFFICES: "TRUE", REPORT_EMAIL_TO: INBOX };

  it("sends to the office only when switched on, the email is confirmed with a source, and the register is real", () => {
    expect(
      chooseRecipient({ authority: verifiedOffice(), register: realRegister, env: officesOn }),
    ).toEqual({ kind: "office", email: "office@example.gov.ng", authority_id: "A-KWIRS" });
  });

  it("uses the inbox when sending to offices is not switched on", () => {
    for (const value of [undefined, "", "false", "yes", "1"]) {
      expect(
        chooseRecipient({
          authority: verifiedOffice(),
          register: realRegister,
          env: { REPORT_SEND_TO_OFFICES: value, REPORT_EMAIL_TO: INBOX },
        }),
        String(value),
      ).toEqual({ kind: "inbox", email: INBOX });
    }
  });

  it("uses the inbox when the office email still needs checking (verify: true)", () => {
    expect(
      chooseRecipient({
        authority: verifiedOffice({ verify: true }),
        register: realRegister,
        env: officesOn,
      }),
    ).toEqual({ kind: "inbox", email: INBOX });
  });

  it("uses the inbox when the office has no email or no source", () => {
    expect(
      chooseRecipient({
        authority: verifiedOffice({ value: null, verify: true, source: null }),
        register: realRegister,
        env: officesOn,
      }),
    ).toEqual({ kind: "inbox", email: INBOX });
    expect(
      chooseRecipient({
        authority: verifiedOffice({ source: null }),
        register: realRegister,
        env: officesOn,
      }),
    ).toEqual({ kind: "inbox", email: INBOX });
  });

  it("uses the inbox when the register is sample data", () => {
    expect(
      chooseRecipient({ authority: verifiedOffice(), register: REGISTER, env: officesOn }),
    ).toEqual({ kind: "inbox", email: INBOX });
  });

  it("today every office in the data goes to the inbox, even with offices switched on", () => {
    for (const authority of AUTHORITIES.authorities) {
      expect(
        chooseRecipient({ authority, register: REGISTER, env: officesOn }),
        authority.id,
      ).toEqual({ kind: "inbox", email: INBOX });
    }
  });

  it("is null when there is no inbox and no office can be used", () => {
    expect(chooseRecipient({ authority: ombud, register: REGISTER, env: {} })).toBeNull();
    for (const bad of ["", "not an email", "a@b", "x y@z.com"]) {
      expect(
        chooseRecipient({ authority: ombud, register: REGISTER, env: { REPORT_EMAIL_TO: bad } }),
        bad,
      ).toBeNull();
    }
  });
});
