// One-tap report email. Used by BOTH the browser (the preview on the Report
// screen) and the server (POST /api/report), so the preview is exactly what is
// sent. Pure module: no server-only import, no keys, no addresses of its own.
//
// The text is the template complaint (lib/complaint.ts) in English, then in
// Yoruba, with the [your name] and [your phone number] lines replaced by one
// line saying it was sent anonymously. Nothing else is added: no photo, no IP,
// no trade, nothing that is not already in the template.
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
import { stripContacts } from "./text";

/** The line between the English and the Yoruba message. */
export const REPORT_SEPARATOR = "----";
export const MAX_SUBJECT_CHARS = 200;
export const MAX_DEMAND_NAME_CHARS = 80;

/** Only these verdicts can be sent (the others have nothing to report). */
export const REPORTABLE_STATUSES: readonly Status[] = ["AMOUNT_DIFFERS", "NOT_ON_LIST", "PROHIBITED"];

export function isReportable(status: Status): boolean {
  return REPORTABLE_STATUSES.includes(status);
}

/** What the email is built from. The trade is never sent, so it is not here. */
export interface ReportSession {
  demand: Demand;
  demand_name: string | null;
  /** YYYY-MM-DD */
  date_iso: string;
}

export interface ReportEmailInput {
  verdict: ComplaintVerdict;
  session: ReportSession;
  /** The office the message is addressed to. */
  authority: Pick<Authority, "id" | "name_en" | "name_yo">;
}

export interface ReportDraft {
  subject: string;
  body: string;
}

export interface ReportEmail {
  subject: string;
  text: string;
}

/** The body of POST /api/report. */
export interface ReportRequestBody {
  demand: Demand;
  demand_name: string | null;
  date_iso: string;
  office_id?: AuthorityId;
}

/** The demand name as it may be sent: no emails, links or phone numbers, at most 80 characters. */
export function cleanDemandName(name: string | null | undefined): string | null {
  if (!name) return null;
  const clean = stripContacts(name).slice(0, MAX_DEMAND_NAME_CHARS).trim();
  return clean === "" ? null : clean;
}

/** One line, at most 200 characters: no \r or \n can reach the email subject. */
function cleanSubject(subject: string): string {
  return subject
    .replace(/[\r\n]+/g, " ")
    .replace(/ {2,}/g, " ")
    .trim()
    .slice(0, MAX_SUBJECT_CHARS);
}

/** The template draft with the two placeholder lines replaced by the anonymous line. */
function anonymousDraft(input: ReportEmailInput, lang: Language): ReportDraft {
  const session: ComplaintSession = {
    trade: null,
    demand: input.session.demand,
    demand_name: cleanDemandName(input.session.demand_name),
    date_iso: input.session.date_iso,
  };
  const draft = buildComplaint({ verdict: input.verdict, session, authority: input.authority, lang });
  const anonymous = translate(lang, "complaint.anonymous");
  const lines = draft.body
    .split("\n")
    .flatMap((line) => (line === NAME_PLACEHOLDER ? [anonymous] : line === PHONE_PLACEHOLDER ? [] : [line]));
  if (!lines.includes(anonymous)) lines.push(anonymous);
  const body = lines
    .join("\n")
    .replaceAll(NAME_PLACEHOLDER, "")
    .replaceAll(PHONE_PLACEHOLDER, "");
  return { subject: cleanSubject(draft.subject), body };
}

/** The English and Yoruba parts of the report, each with its own subject. */
export function buildReportDrafts(input: ReportEmailInput): Record<Language, ReportDraft> {
  return { en: anonymousDraft(input, "en"), yo: anonymousDraft(input, "yo") };
}

/** The email: English subject; English body, a ---- line, then the Yoruba body. */
export function buildReportEmail(input: ReportEmailInput): ReportEmail {
  const { en, yo } = buildReportDrafts(input);
  return { subject: en.subject, text: `${en.body}\n\n${REPORT_SEPARATOR}\n\n${yo.body}` };
}

/** What the browser posts: the demand, a cleaned name, the date and the office. */
export function reportRequestBody(session: ReportSession, officeId: AuthorityId): ReportRequestBody {
  return {
    demand: session.demand,
    demand_name: cleanDemandName(session.demand_name),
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
