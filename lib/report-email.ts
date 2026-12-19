// One-tap report email. Used by BOTH the browser (the preview on the Report
// screen) and the server (POST /api/report), so the preview is exactly what is
// sent. Pure module: no server-only import, no keys, no addresses of its own.
//
// The email is the English template complaint (lib/complaint.ts) only, with
// the [your name] and [your phone number] lines replaced by one line saying it
// was sent anonymously, and without the "I can provide a photo" line (nobody
// can send the photo). Nothing else is added: no photo, no IP, no trade,
// nothing that is not already in the template. The Yoruba version of the same
// draft is shown on the screen so the user can read it, but is never sent.
//
// No free text: a name the user typed for the demand is NEVER used. The
// demand is described by the register rule name, or the generic words.
import {
  NAME_PLACEHOLDER,
  PHONE_PLACEHOLDER,
  buildComplaint,
  type ComplaintSession,
  type ComplaintVerdict,
} from "./complaint";
import type { AuthorityId, Demand, Route, Status } from "./engine";
import type { Authority } from "./engine/schema";
import { translate, type Language } from "./i18n";
import { isReportRef } from "./report-ref";

export const MAX_SUBJECT_CHARS = 200;

/** Only these verdicts can be sent (the others have nothing to report). */
export const REPORTABLE_STATUSES: readonly Status[] = ["AMOUNT_DIFFERS", "NOT_ON_LIST", "PROHIBITED"];

export function isReportable(status: Status): boolean {
  return REPORTABLE_STATUSES.includes(status);
}

/**
 * What the email is built from. The trade and the typed demand name are never
 * sent, so they are not here (and are ignored if a caller passes them).
 */
export interface ReportSession {
  demand: Demand;
  /** YYYY-MM-DD */
  date_iso: string;
}

export interface ReportEmailInput {
  /** is_sample: the rule's amount is a sample, so the email says so. */
  verdict: ComplaintVerdict & { is_sample?: boolean };
  session: ReportSession;
  /** The office the message is addressed to. */
  authority: Pick<Authority, "id" | "name_en" | "name_yo">;
  /**
   * The reference number (lib/report-ref.ts). Only the server has one: it
   * starts the subject and is the last line of the body. Without it (the
   * browser preview) the email is the same apart from the reference.
   */
  ref?: string;
}

export interface ReportDraft {
  subject: string;
  body: string;
}

export interface ReportEmail {
  subject: string;
  text: string;
}

/** The body of POST /api/report: no typed name, no free text. */
export interface ReportRequestBody {
  demand: Demand;
  date_iso: string;
  office_id?: AuthorityId;
}

/** One line, at most 200 characters: no \r or \n can reach the email subject. */
function cleanSubject(subject: string): string {
  return subject
    .replace(/[\r\n]+/g, " ")
    .replace(/ {2,}/g, " ")
    .trim()
    .slice(0, MAX_SUBJECT_CHARS);
}

/**
 * The template draft with the two placeholder lines replaced by the anonymous
 * line, and the photo line (and the blank line after it) removed.
 */
function anonymousDraft(input: ReportEmailInput, lang: Language): ReportDraft {
  // Always null: the typed name is free text and never goes in the email.
  const session: ComplaintSession = {
    trade: null,
    demand: input.session.demand,
    demand_name: null,
    date_iso: input.session.date_iso,
  };
  const draft = buildComplaint({ verdict: input.verdict, session, authority: input.authority, lang });
  const anonymous = translate(lang, "complaint.anonymous");
  const photo = translate(lang, "complaint.photo");
  const template = draft.body.split("\n");
  const photoAt = template.indexOf(photo);
  if (photoAt !== -1) template.splice(photoAt, template[photoAt + 1] === "" ? 2 : 1);
  const lines = template.flatMap((line) =>
    line === NAME_PLACEHOLDER ? [anonymous] : line === PHONE_PLACEHOLDER ? [] : [line],
  );
  if (!lines.includes(anonymous)) lines.push(anonymous);
  // A sample amount must not reach an office as if it were official: say so,
  // just before the requests (which ask for the correct rate).
  if (input.verdict.is_sample === true) {
    const at = lines.indexOf(translate(lang, "complaint.requests"));
    if (at !== -1) lines.splice(at, 0, translate(lang, "complaint.sample_note"), "");
  }
  const body = lines
    .join("\n")
    .replaceAll(NAME_PLACEHOLDER, "")
    .replaceAll(PHONE_PLACEHOLDER, "");
  return { subject: cleanSubject(draft.subject), body };
}

/**
 * The anonymous draft in English and in Yoruba. Only English is sent; the
 * Yoruba one is shown on the screen so the user can read what is sent.
 */
export function buildReportDrafts(input: ReportEmailInput): Record<Language, ReportDraft> {
  return { en: anonymousDraft(input, "en"), yo: anonymousDraft(input, "yo") };
}

/**
 * The email: the English anonymous draft only (subject and body). With a ref,
 * the subject starts with "[LC-...] " and the body ends with "Reference: LC-..."
 * (English, like the rest of the email). A ref in any other format throws.
 */
export function buildReportEmail(input: ReportEmailInput): ReportEmail {
  const en = anonymousDraft(input, "en");
  if (input.ref === undefined) return { subject: en.subject, text: en.body };
  if (!isReportRef(input.ref)) throw new Error("buildReportEmail: not a reference number");
  return {
    subject: cleanSubject(`[${input.ref}] ${en.subject}`),
    text: `${en.body}\n\nReference: ${input.ref}`,
  };
}

/** What the browser posts: the demand, the date and the office. Never the typed name. */
export function reportRequestBody(session: ReportSession, officeId: AuthorityId): ReportRequestBody {
  return {
    demand: session.demand,
    date_iso: session.date_iso,
    office_id: officeId,
  };
}

const EMAIL = /^[^\s@<>,;"'?&#/:]+@[^\s@<>,;"'?&#/:]+\.[^\s@<>,;"'?&#/:]+$/;

export function looksLikeEmail(value: string | null | undefined): value is string {
  return typeof value === "string" && EMAIL.test(value);
}

export type Recipient =
  | { kind: "office"; email: string; authority_id: AuthorityId }
  | { kind: "inbox"; email: string };

type Env = Record<string, string | undefined>;

/** The office's email is confirmed: a valid address, verify: false and a source. */
export function hasConfirmedEmail(authority: Pick<Authority, "contacts">): boolean {
  const email = authority.contacts.email;
  return (
    email.value !== null &&
    looksLikeEmail(email.value.trim()) &&
    email.verify === false &&
    typeof email.source === "string" &&
    email.source.trim() !== ""
  );
}

/**
 * True when a report can go straight to this office: it is on the route with
 * no condition (not "if named on the ticket", "if the first office does not
 * fix it", "if threatened" or "for information") and its email is confirmed.
 */
export function canSendDirect(
  routes: readonly Route[],
  id: AuthorityId,
  lookup: (id: AuthorityId) => Pick<Authority, "contacts">,
): boolean {
  const route = routes.find((r) => r.id === id);
  return route !== undefined && route.condition === null && hasConfirmedEmail(lookup(id));
}

/**
 * The office a report is addressed to, used by the browser (preview) and the
 * server (send) alike, whatever REPORT_SEND_TO_OFFICES says, so the preview
 * is always the text that is sent: the chosen office if a report can go
 * straight to it (canSendDirect), else the first office on the route that
 * can. When none can: the chosen office if it is on the route, else the first
 * office (the reports desk then passes the report on).
 */
export function reportOfficeId(
  routes: readonly Route[],
  lookup: (id: AuthorityId) => Pick<Authority, "contacts">,
  preferred?: AuthorityId,
): AuthorityId {
  if (preferred !== undefined && canSendDirect(routes, preferred, lookup)) return preferred;
  const direct = routes.find((r) => canSendDirect(routes, r.id, lookup));
  if (direct) return direct.id;
  return preferred !== undefined && routes.some((r) => r.id === preferred) ? preferred : routes[0].id;
}

/**
 * Who receives the report. The office itself when REPORT_SEND_TO_OFFICES is
 * "true", the office is on the route with no condition (direct) and its email
 * is confirmed (verify: false) with a source (AGENTS.md: only verified
 * reporting channels). Otherwise the Levy Check inbox in REPORT_EMAIL_TO,
 * which passes reports on. null when neither is usable. A report based on a
 * sample amount says so in its text.
 */
export function chooseRecipient({
  authority,
  env,
  direct,
}: {
  authority: Pick<Authority, "id" | "contacts">;
  env: Env;
  /** The office has no condition on the route (see canSendDirect). */
  direct: boolean;
}): Recipient | null {
  const officesOn = env.REPORT_SEND_TO_OFFICES?.trim().toLowerCase() === "true";
  if (officesOn && direct && hasConfirmedEmail(authority)) {
    return {
      kind: "office",
      email: authority.contacts.email.value!.trim(),
      authority_id: authority.id as AuthorityId,
    };
  }
  const inbox = env.REPORT_EMAIL_TO?.trim();
  return looksLikeEmail(inbox) ? { kind: "inbox", email: inbox } : null;
}
