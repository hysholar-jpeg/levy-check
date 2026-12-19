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
  buildReportDrafts,
  buildReportEmail,
  chooseRecipient,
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
const t04Session = { demand: t04Demand, date_iso: "2026-12-18" };
const ombud = getAuthority("A-OMBUD");
const BSTICK = REGISTER.rules.find((r) => r.id === "B-STICK")!;

describe("buildReportEmail", () => {
  const email = buildReportEmail({ verdict: t04Verdict, session: t04Session, authority: ombud });

  it("has no [your name] or [your phone number] placeholders", () => {
    expect(email.text).not.toContain(NAME_PLACEHOLDER);
    expect(email.text).not.toContain(PHONE_PLACEHOLDER);
    expect(email.subject).not.toContain("[");
  });

  it("says in English that it was sent anonymously", () => {
    expect(email.text).toContain(en["complaint.anonymous"]);
    expect(en["complaint.anonymous"]).toBe(
      "Sent anonymously through Levy Check. Levy Check does not collect the sender's name or phone number.",
    );
  });

  it("is the English anonymous draft only: no ---- line and no Yoruba", () => {
    const drafts = buildReportDrafts({ verdict: t04Verdict, session: t04Session, authority: ombud });
    expect(email).toEqual({ subject: drafts.en.subject, text: drafts.en.body });
    expect(email.text).not.toContain("----");
    expect(email.text).not.toContain(yo["complaint.anonymous"]);
    expect(email.text).not.toContain(drafts.yo.body);
    expect(email.text).not.toContain("Ìlànà");
    expect(email.text).not.toContain(ombud.name_yo);

    // The template with the placeholder lines swapped for the anonymous line.
    for (const lang of ["en", "yo"] as const) {
      const template = buildComplaint({
        verdict: t04Verdict,
        session: { ...t04Session, trade: null, demand_name: null },
        authority: ombud,
        lang,
      });
      const anon = lang === "en" ? en["complaint.anonymous"] : yo["complaint.anonymous"];
      expect(drafts[lang].body).toBe(
        template.body.replace(`${NAME_PLACEHOLDER}\n${PHONE_PLACEHOLDER}`, anon),
      );
    }
  });

  it("cites B-STICK and its source for the T04 demand, once, in English", () => {
    expect(email.text).toContain("Rule B-STICK");
    expect(email.text.split(BSTICK.source_title).length - 1).toBe(1);
    expect(email.text).toContain(ombud.name_en);
    expect(email.text).toContain("2,000");
  });

  it("never offers a photo of the ticket (nobody can send it), in either language", () => {
    const fromPhoto = { ...t04Demand, source: "photo" as const, confidence: 0.9 };
    const verdict = evaluate(fromPhoto, REGISTER);
    const session = { demand: fromPhoto, date_iso: "2026-12-18" };
    // The template the user sends themselves still has the photo line.
    const template = buildComplaint({
      verdict,
      session: { ...session, trade: null, demand_name: null },
      authority: ombud,
      lang: "en",
    });
    expect(template.body).toContain(en["complaint.photo"]);

    const photoEmail = buildReportEmail({ verdict, session, authority: ombud });
    expect(photoEmail.text).not.toContain(en["complaint.photo"]);
    expect(photoEmail.text.toLowerCase()).not.toContain("photo");
    expect(photoEmail.text).not.toMatch(/\n\n\n/);
    expect(photoEmail.text).toContain(`${en["complaint.thanks"]}\n${en["complaint.anonymous"]}`);

    const drafts = buildReportDrafts({ verdict, session, authority: ombud });
    expect(drafts.yo.body).not.toContain(yo["complaint.photo"]);
    expect(drafts.yo.body).not.toMatch(/\n\n\n/);
    expect(photoEmail.text).toBe(drafts.en.body);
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

  it("ignores any typed demand name: the email is built as if it were null", () => {
    // A name typed by the user is free text: it is never put in the email.
    const typed = [
      "Call (0803) 123 4567",
      "Mr Bello the collector is a thief",
      "evil.com/pay",
      "\nInjected line",
      "security\r\nlevy",
    ];
    for (const demand_name of typed) {
      const named = buildReportEmail({
        verdict: t04Verdict,
        session: { ...t04Session, demand_name } as typeof t04Session,
        authority: ombud,
      });
      expect(named, demand_name).toEqual(email);
    }
    const all = buildReportEmail({
      verdict: t04Verdict,
      session: { ...t04Session, demand_name: typed.join(" ") } as typeof t04Session,
      authority: ombud,
    });
    for (const text of [all.subject, all.text]) {
      for (const bad of ["0803", "123 4567", "Bello", "thief", "evil.com", "Injected", "security"]) {
        expect(text).not.toContain(bad);
      }
    }
    expect(all.subject).not.toMatch(/[\r\n]/);
  });

  it("describes the demand by the register rule name, or the generic words when there is no rule", () => {
    expect(email.subject).toContain(BSTICK.name_en);
    const other = demand({ demand_kind: "other", amount_ngn: 1500 });
    const otherVerdict = evaluate(other, REGISTER);
    expect(otherVerdict.rule).toBeNull();
    const generic = buildReportEmail({
      verdict: otherVerdict,
      session: { demand: other, demand_name: "Mr Bello security levy" } as unknown as typeof t04Session,
      authority: ombud,
    });
    expect(generic.subject).toContain(en["complaint.generic_demand"]);
    expect(generic.text).not.toContain("Bello");
  });

  it("keeps the subject on one line and at most 200 characters", () => {
    expect(email.subject).not.toMatch(/[\r\n]/);
    expect(email.subject.length).toBeLessThanOrEqual(200);
  });
});

describe("buildReportEmail with a reference number", () => {
  const input = { verdict: t04Verdict, session: t04Session, authority: ombud };
  const plain = buildReportEmail(input);
  const REF = "LC-261219-4F7K";

  it("without a ref is exactly as before (the browser preview)", () => {
    expect(buildReportEmail({ ...input, ref: undefined })).toEqual(plain);
    expect(plain.subject).not.toContain("LC-");
    expect(plain.text).not.toContain("Reference");
  });

  it("puts the ref at the start of the subject and as the last line of the body, in English", () => {
    const withRef = buildReportEmail({ ...input, ref: REF });
    expect(withRef.subject).toBe(`[${REF}] ${plain.subject}`);
    expect(withRef.text).toBe(`${plain.text}\n\nReference: ${REF}`);
    expect(withRef.text.split("\n").at(-1)).toBe(`Reference: ${REF}`);
    // Apart from the reference, the sent text is the preview.
    expect(withRef.text.replace(`\n\nReference: ${REF}`, "")).toBe(plain.text);
    expect(withRef.subject.replace(`[${REF}] `, "")).toBe(plain.subject);
  });

  it("with a ref the subject is still one line of at most 200 characters", () => {
    const withRef = buildReportEmail({ ...input, ref: REF });
    expect(withRef.subject.length).toBeLessThanOrEqual(200);
    expect(withRef.subject).not.toMatch(/[\r\n]/);
  });

  it("refuses a ref that is not in the LC-YYMMDD-XXXX format", () => {
    for (const bad of ["LC-261219-0000", "x\nBcc: a@b.c", "LC-261219-4F7K\n", ""]) {
      expect(() => buildReportEmail({ ...input, ref: bad }), JSON.stringify(bad)).toThrow();
    }
  });
});

describe("reportRequestBody", () => {
  it("sends only the demand, the date and the office: never the typed name", () => {
    const body = reportRequestBody(
      { ...t04Session, demand_name: "Mr Bello 08031234567" } as typeof t04Session,
      "A-OMBUD",
    );
    expect(body).toEqual({
      demand: t04Demand,
      date_iso: "2026-12-18",
      office_id: "A-OMBUD",
    });
    expect(Object.keys(body).sort()).toEqual(["date_iso", "demand", "office_id"]);
    expect(JSON.stringify(body)).not.toContain("Bello");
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
