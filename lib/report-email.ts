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
import type { AuthorityId, Demand, Status } from "./engine";
import type { Authority, Register } from "./engine/schema";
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
  verdict: ComplaintVerdict;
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

/** True when the register is sample data: its version says so, or any rule is a sample. */
export function registerIsSample(register: Pick<Register, "version" | "rules">): boolean {
  return (
    register.version.toLowerCase().includes("sample") || register.rules.some((r) => r.is_sample)
  );
}

const EMAIL = /^[^\s@<>,;"'?&#/:]+@[^\s@<>,;"'?&#/:]+\.[^\s@<>,;"'?&#/:]+$/;

export function looksLikeEmail(value: string | null | undefined): value is string {
  return typeof value === "string" && EMAIL.test(value);
}

export type Recipient =
  | { kind: "office"; email: string; authority_id: AuthorityId }
  | { kind: "inbox"; email: string };

type Env = Record<string, string | undefined>;

/**
 * Who receives the report. The office itself ONLY when all of these hold:
 * REPORT_SEND_TO_OFFICES is "true", the office email is confirmed
 * (verify: false) with a source, and the register is not sample data
 * (AGENTS.md: only verified reporting channels; sample amounts must not
 * produce real complaints). Otherwise the Levy Check inbox in
 * REPORT_EMAIL_TO, which passes reports on. null when neither is usable.
 */
export function chooseRecipient({
  authority,
  register,
  env,
}: {
  authority: Pick<Authority, "id" | "contacts">;
  register: Pick<Register, "version" | "rules">;
  env: Env;
}): Recipient | null {
  const officesOn = env.REPORT_SEND_TO_OFFICES?.trim().toLowerCase() === "true";
  const email = authority.contacts.email;
  const confirmed =
    email.value !== null &&
    looksLikeEmail(email.value.trim()) &&
    email.verify === false &&
    typeof email.source === "string" &&
    email.source.trim() !== "";
  if (officesOn && confirmed && !registerIsSample(register)) {
    return { kind: "office", email: email.value!.trim(), authority_id: authority.id as AuthorityId };
  }
  const inbox = env.REPORT_EMAIL_TO?.trim();
  return looksLikeEmail(inbox) ? { kind: "inbox", email: inbox } : null;
}
