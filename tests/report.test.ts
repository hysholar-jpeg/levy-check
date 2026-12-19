// Report screen and My Cases helpers (lib/report.ts).
import { describe, expect, it } from "vitest";
import type { Case } from "@/lib/cases";
import { buildPickDemand, createSession } from "@/lib/check-session";
import { buildComplaint, NAME_PLACEHOLDER, PHONE_PLACEHOLDER } from "@/lib/complaint";
import { evaluate } from "@/lib/engine";
import { REGISTER, getAuthority } from "@/lib/engine/data";
import {
  caseAuthorityIds,
  chooseDraftOffice,
  complaintRequestBody,
  draftText,
  escalationForCase,
  firstComplaintDate,
  gmailLink,
  mailtoLink,
  officeEmail,
  parseDraft,
  whatsappLink,
} from "@/lib/report";
import { looksLikeContact } from "@/lib/text";

const t04 = createSession({
  demand: buildPickDemand({ demand_kind: "road_sticker", amount_ngn: 2000 }),
  trade: null,
  demand_name: null,
  now: new Date("2026-12-18T10:00:00"),
});
const t04Verdict = evaluate(t04.demand, REGISTER);
const draft = buildComplaint({
  verdict: t04Verdict,
  session: t04,
  authority: getAuthority("A-OMBUD"),
  lang: "en",
});

describe("share links", () => {
  it("wa.me link carries exactly the subject and body", () => {
    const link = whatsappLink(draft);
    expect(link.startsWith("https://wa.me/?text=")).toBe(true);
    const text = decodeURIComponent(link.slice("https://wa.me/?text=".length));
    expect(text).toBe(`${draft.subject}\n\n${draft.body}`);
    expect(text).toBe(draftText(draft));
  });

  it("mailto has an empty recipient when the data has no email", () => {
    const link = mailtoLink(draft, officeEmail(getAuthority("A-LG")));
    expect(link.startsWith("mailto:?subject=")).toBe(true);
    const url = new URL(link);
    expect(url.searchParams.get("subject")).toBe(draft.subject);
    expect(url.searchParams.get("body")).toBe(draft.body);
    expect([...url.searchParams.keys()]).toEqual(["subject", "body"]);
  });

  it("mailto uses only the email in the data file", () => {
    const email = officeEmail(getAuthority("A-KWIRS"));
    expect(email).toBe(getAuthority("A-KWIRS").contacts.email.value);
    const link = mailtoLink(draft, email);
    expect(link.startsWith(`mailto:${email}?subject=`)).toBe(true);
  });

  it("mailto drops a recipient that is not a plain address", () => {
    expect(mailtoLink(draft, "x@y.com?cc=z@w.com").startsWith("mailto:?subject=")).toBe(true);
  });

  it("Gmail link opens Gmail's compose page with the office email, subject and body", () => {
    const email = officeEmail(getAuthority("A-OMBUD"));
    const url = new URL(gmailLink(draft, email));
    expect(`${url.origin}${url.pathname}`).toBe("https://mail.google.com/mail/");
    expect(url.searchParams.get("view")).toBe("cm");
    expect(url.searchParams.get("fs")).toBe("1");
    expect(url.searchParams.get("to")).toBe("contactus@taxombud.gov.ng");
    expect(url.searchParams.get("su")).toBe(draft.subject);
    expect(url.searchParams.get("body")).toBe(draft.body);
    expect([...url.searchParams.keys()]).toEqual(["view", "fs", "to", "su", "body"]);
  });

  it("Gmail link has an empty recipient when the data has none or it is not a plain address", () => {
    for (const email of [officeEmail(getAuthority("A-LG")), "x@y.com&cc=z@w.com", "x@y.com?bcc=z@w.com"]) {
      const url = new URL(gmailLink(draft, email));
      expect(url.searchParams.get("to"), String(email)).toBe("");
      expect(url.searchParams.getAll("cc")).toEqual([]);
      expect(url.searchParams.getAll("bcc")).toEqual([]);
    }
  });

  it("link text never contains anything that is not in the draft", () => {
    for (const lang of ["en", "yo"] as const) {
      const d = buildComplaint({
        verdict: t04Verdict,
        session: t04,
        authority: getAuthority("A-OMBUD"),
        lang,
      });
      const wa = decodeURIComponent(whatsappLink(d).split("?text=")[1]);
      expect(wa).toBe(draftText(d));
      const mail = new URL(mailtoLink(d, null));
      expect(`${mail.searchParams.get("subject")}\n\n${mail.searchParams.get("body")}`).toBe(
        draftText(d),
      );
      expect(looksLikeContact(wa)).toBe(false);
      expect(wa).toContain(NAME_PLACEHOLDER);
      expect(wa).toContain(PHONE_PLACEHOLDER);
    }
  });
});

describe("choosing the draft office", () => {
  const routes = t04Verdict.authorities;

  it("T04 routes Tax Ombud, Police (if threats), KW-IRS (for information)", () => {
    expect(routes).toEqual([
      { id: "A-OMBUD", condition: null },
      { id: "A-POLICE", condition: "if_threats" },
      { id: "A-KWIRS", condition: "for_information" },
    ]);
  });

  it("defaults to the first office and accepts a routed choice", () => {
    expect(chooseDraftOffice(routes, null)).toBe("A-OMBUD");
    expect(chooseDraftOffice(routes, "A-KWIRS")).toBe("A-KWIRS");
  });

  it("ignores an office that is not routed", () => {
    expect(chooseDraftOffice(routes, "A-LG")).toBe("A-OMBUD");
    expect(chooseDraftOffice([], "A-LG")).toBeNull();
  });

  it("puts the draft office first in a saved case", () => {
    expect(caseAuthorityIds(routes, "A-KWIRS")).toEqual(["A-KWIRS", "A-OMBUD", "A-POLICE"]);
    expect(caseAuthorityIds(routes, "A-OMBUD")).toEqual(["A-OMBUD", "A-POLICE", "A-KWIRS"]);
  });
});

describe("API request and reply", () => {
  it("builds the /api/complaint body", () => {
    const body = complaintRequestBody(t04Verdict, t04, "A-OMBUD", "yo");
    expect(body.authority_id).toBe("A-OMBUD");
    expect(body.lang).toBe("yo");
    expect(body.verdict.rule).toEqual({ id: "B-STICK" });
    expect(body.session.date_iso).toBe("2026-12-18");
  });

  it("accepts only a subject and body of text", () => {
    expect(parseDraft({ subject: "S", body: "B" })).toEqual({ subject: "S", body: "B" });
    expect(parseDraft({ subject: "", body: "B" })).toBeNull();
    expect(parseDraft({ error: "ai_unavailable" })).toBeNull();
    expect(parseDraft(null)).toBeNull();
  });
});

describe("escalation for a saved case", () => {
  const saved: Case = {
    id: "c1",
    created_at: new Date("2026-12-18T10:00:00").toISOString(),
    status: "PROHIBITED",
    rule_id: "B-STICK",
    rule_name_en: "x",
    rule_name_yo: "y",
    demand_name: null,
    amount_ngn: 2000,
    authority_ids: ["A-OMBUD", "A-POLICE", "A-KWIRS"],
    drafts: { en: draft, yo: draft },
    follow_up_date: "2026-12-25",
    escalated_at: null,
  };

  it("is addressed to the Tax Ombud and names the first complaint date", () => {
    expect(firstComplaintDate(saved)).toBe("2026-12-18");
    for (const lang of ["en", "yo"] as const) {
      const d = escalationForCase(saved, lang);
      const ombud = getAuthority("A-OMBUD");
      expect(d.body).toContain(lang === "yo" ? ombud.name_yo : ombud.name_en);
      expect(d.body).toContain("2026-12-18");
      expect(d.body).toContain(NAME_PLACEHOLDER);
      expect(looksLikeContact(draftText(d))).toBe(false);
    }
  });

  it("names the first office when it was not the Tax Ombud", () => {
    const d = escalationForCase({ ...saved, authority_ids: ["A-LG", "A-OMBUD"] }, "en");
    expect(d.body).toContain(getAuthority("A-LG").name_en);
    expect(d.body).toContain("2026-12-18");
  });
});
