// Report screen and My Cases helpers (BRIEF 4.1 screens 5 and 6). Pure module:
// safe in the browser and in tests. Links only carry the draft text and, for
// email, an address that is already in data/authorities.json.
import type { Case, DraftText } from "./cases";
import type { CheckSession } from "./check-session";
import { localDateIso } from "./check-session";
import { buildEscalation, type ComplaintSession, type ComplaintVerdict } from "./complaint";
import type { AuthorityId, Route, Verdict } from "./engine";
import { REGISTER, getAuthority } from "./engine/data";
import type { Authority } from "./engine/schema";
import type { Language } from "./i18n";

/** The text that goes into WhatsApp, the clipboard and an email body. */
export function draftText(draft: DraftText): string {
  return `${draft.subject}\n\n${draft.body}`;
}

/** WhatsApp share link with the draft and nothing else. */
export function whatsappLink(draft: DraftText): string {
  return `https://wa.me/?text=${encodeURIComponent(draftText(draft))}`;
}

const SIMPLE_EMAIL = /^[^\s@?&#/:]+@[^\s@?&#/:]+\.[^\s@?&#/:]+$/;

/** The office email from the data file, or null. Never invented. */
export function officeEmail(authority: Pick<Authority, "contacts">): string | null {
  const value = authority.contacts.email.value;
  return value !== null && SIMPLE_EMAIL.test(value) ? value : null;
}

/** mailto: link with the draft subject and body; empty recipient when the data has none. */
export function mailtoLink(draft: DraftText, email: string | null): string {
  const to = email !== null && SIMPLE_EMAIL.test(email) ? email : "";
  return `mailto:${to}?subject=${encodeURIComponent(draft.subject)}&body=${encodeURIComponent(draft.body)}`;
}

/**
 * Gmail's compose page in the browser, with the office email, subject and
 * body filled in. For laptops with no email app, where mailto: does nothing.
 * Nothing is sent until the person presses Send in Gmail.
 */
export function gmailLink(draft: DraftText, email: string | null): string {
  const to = email !== null && SIMPLE_EMAIL.test(email) ? email : "";
  const params = new URLSearchParams({ view: "cm", fs: "1", to, su: draft.subject, body: draft.body });
  return `https://mail.google.com/mail/?${params.toString()}`;
}

/** The office the draft is addressed to: the chosen one if it is routed, else the first. */
export function chooseDraftOffice(routes: Route[], chosen: AuthorityId | null): AuthorityId | null {
  if (chosen !== null && routes.some((r) => r.id === chosen)) return chosen;
  return routes[0]?.id ?? null;
}

/** Authority ids for a saved case: the office the draft went to first, then the rest in routing order. */
export function caseAuthorityIds(routes: Route[], draftOffice: AuthorityId): AuthorityId[] {
  return [draftOffice, ...routes.map((r) => r.id).filter((id) => id !== draftOffice)];
}

/** The body of POST /api/complaint (lib/server/complaint-handler.ts). */
export function complaintRequestBody(
  verdict: Verdict,
  session: CheckSession,
  authorityId: AuthorityId,
  lang: Language,
) {
  return {
    verdict: {
      status: verdict.status,
      rule: verdict.rule ? { id: verdict.rule.id } : null,
      citations: verdict.citations.map((c) => ({ title: c.title })),
      register_version: verdict.register_version,
    },
    session: {
      trade: session.trade,
      demand_name: session.demand_name ? session.demand_name.slice(0, 80) : null,
      date_iso: session.date_iso,
      demand: session.demand,
    },
    authority_id: authorityId,
    lang,
  };
}

/** A draft from the API, or null if the reply is not a usable draft. */
export function parseDraft(value: unknown): DraftText | null {
  if (typeof value !== "object" || value === null) return null;
  const { subject, body } = value as Record<string, unknown>;
  if (typeof subject !== "string" || typeof body !== "string") return null;
  if (subject.trim() === "" || body.trim() === "") return null;
  return { subject, body };
}

/**
 * The escalation draft to the Office of the Tax Ombud for a saved case. It
 * uses only what the case kept (no trade, place or collector) and names the
 * date the case was saved as the first complaint date.
 */
export function escalationForCase(saved: Case, lang: Language): DraftText {
  const rule = saved.rule_id ? (REGISTER.rules.find((r) => r.id === saved.rule_id) ?? null) : null;
  const verdict: ComplaintVerdict = {
    status: saved.status,
    rule: rule
      ? { id: rule.id, name_en: rule.name_en, name_yo: rule.name_yo, source_title: rule.source_title }
      : null,
    citations: [],
    register_version: REGISTER.version,
  };
  const firstDate = firstComplaintDate(saved);
  const session: ComplaintSession = {
    trade: null,
    demand_name: saved.demand_name,
    date_iso: firstDate,
    demand: {
      demand_kind: null,
      amount_ngn: saved.amount_ngn,
      frequency: null,
      collector_type: null,
      place_type: null,
      receipt: null,
      lga: null,
      source: "pick",
      confidence: 1,
      missing_fields: [],
    },
  };
  const firstOffice = getAuthority(saved.authority_ids[0] ?? "A-OMBUD");
  return buildEscalation({
    verdict,
    session,
    authority: firstOffice,
    lang,
    first_complaint_date: firstDate,
  });
}

/** The local day a case was saved, YYYY-MM-DD. */
export function firstComplaintDate(saved: Pick<Case, "created_at">): string {
  const date = new Date(saved.created_at);
  return Number.isNaN(date.getTime()) ? saved.created_at.slice(0, 10) : localDateIso(date);
}
