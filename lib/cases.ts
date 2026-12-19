// My Cases (BRIEF 4.1 screen 6): saved on this phone only, in localStorage.
// No personal data: no names, phone numbers, plates or photos are stored.
// Pure functions take a storage; the browser default is window.localStorage.
import type { AuthorityId, Status, Verdict } from "./engine";

export const CASES_KEY = "levycheck.cases";
export const FOLLOW_UP_DAYS = 7;

export interface DraftText {
  subject: string;
  body: string;
}

export interface Case {
  id: string;
  /** ISO time the case was saved. */
  created_at: string;
  status: Status;
  rule_id: string | null;
  rule_name_en: string | null;
  rule_name_yo: string | null;
  demand_name: string | null;
  amount_ngn: number | null;
  authority_ids: AuthorityId[];
  drafts: { en: DraftText; yo: DraftText };
  /** YYYY-MM-DD. Defaults to 7 days after created_at. */
  follow_up_date: string;
  /** ISO time the escalation draft was made, or null. */
  escalated_at: string | null;
  /**
   * The reference number of a report sent with Send report (LC-YYMMDD-XXXX),
   * or null when the server gave none. Absent for cases saved without sending
   * and for cases saved before this field existed.
   */
  report_ref?: string | null;
  /** ISO time the report was sent with Send report. Absent like report_ref. */
  sent_at?: string | null;
}

/** The fields a caller supplies; id, created_at and the defaults are filled in. */
export type NewCase = Omit<Case, "id" | "created_at" | "follow_up_date" | "escalated_at"> & {
  follow_up_date?: string;
};

export type StorageLike = Pick<Storage, "getItem" | "setItem">;

/** window.localStorage when it can be used, else null (server render, private mode). */
export function browserStorage(): StorageLike | null {
  try {
    return typeof window !== "undefined" && window.localStorage ? window.localStorage : null;
  } catch {
    return null;
  }
}

/** The date 7 days after a YYYY-MM-DD date or ISO time, as YYYY-MM-DD (UTC). */
export function defaultFollowUp(dateIso: string): string {
  const day = dateIso.slice(0, 10);
  const date = new Date(`${day}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) throw new Error("defaultFollowUp: not a date");
  date.setUTCDate(date.getUTCDate() + FOLLOW_UP_DAYS);
  return date.toISOString().slice(0, 10);
}

/** Case fields taken from a verdict: status, rule and the offices to report to. */
export function caseFieldsFromVerdict(
  verdict: Verdict,
): Pick<Case, "status" | "rule_id" | "rule_name_en" | "rule_name_yo" | "authority_ids"> {
  return {
    status: verdict.status,
    rule_id: verdict.rule?.id ?? null,
    rule_name_en: verdict.rule?.name_en ?? null,
    rule_name_yo: verdict.rule?.name_yo ?? null,
    authority_ids: verdict.authorities.map((r) => r.id),
  };
}

const STATUSES = new Set<string>([
  "APPROVED",
  "APPROVED_RATE_UNKNOWN",
  "AMOUNT_DIFFERS",
  "PROHIBITED",
  "NOT_ON_LIST",
  "UNSURE",
]);
const AUTHORITIES = new Set<string>(["A-KWIRS", "A-OMBUD", "A-LG", "A-PCC", "A-POLICE"]);

const str = (v: unknown): v is string => typeof v === "string";
const strOrNull = (v: unknown) => v === null || str(v);
const isDraft = (v: unknown): v is DraftText =>
  typeof v === "object" && v !== null && str((v as DraftText).subject) && str((v as DraftText).body);

/** A light check of one stored case, so a damaged entry is skipped, not shown. */
function isCase(v: unknown): v is Case {
  if (typeof v !== "object" || v === null) return false;
  const c = v as Record<string, unknown>;
  const drafts = c.drafts as Record<string, unknown> | null | undefined;
  return (
    str(c.id) &&
    str(c.created_at) &&
    str(c.status) &&
    STATUSES.has(c.status) &&
    strOrNull(c.rule_id) &&
    strOrNull(c.rule_name_en) &&
    strOrNull(c.rule_name_yo) &&
    strOrNull(c.demand_name) &&
    (c.amount_ngn === null || typeof c.amount_ngn === "number") &&
    Array.isArray(c.authority_ids) &&
    c.authority_ids.every((id) => str(id) && AUTHORITIES.has(id)) &&
    typeof drafts === "object" &&
    drafts !== null &&
    isDraft(drafts.en) &&
    isDraft(drafts.yo) &&
    str(c.follow_up_date) &&
    strOrNull(c.escalated_at) &&
    // Optional: older cases do not have them.
    (c.report_ref === undefined || strOrNull(c.report_ref)) &&
    (c.sent_at === undefined || strOrNull(c.sent_at))
  );
}

/** All saved cases, newest first. Corrupt storage gives an empty list. */
export function listCases(storage: StorageLike | null = browserStorage()): Case[] {
  if (!storage) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(storage.getItem(CASES_KEY) ?? "[]");
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];
  return parsed
    .filter(isCase)
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
}

function writeCases(storage: StorageLike, cases: Case[]): void {
  storage.setItem(CASES_KEY, JSON.stringify(cases));
}

function newId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `case-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/** Save a new case. Returns it, or null when there is no storage. */
export function saveCase(
  input: NewCase,
  storage: StorageLike | null = browserStorage(),
  now: Date = new Date(),
): Case | null {
  if (!storage) return null;
  const created_at = now.toISOString();
  const saved: Case = {
    ...input,
    id: newId(),
    created_at,
    follow_up_date: input.follow_up_date ?? defaultFollowUp(created_at),
    escalated_at: null,
  };
  writeCases(storage, [saved, ...listCases(storage)]);
  return saved;
}

/** Change fields of a saved case (not its id or created_at). Returns the new case, or null. */
export function updateCase(
  id: string,
  patch: Partial<Omit<Case, "id" | "created_at">>,
  storage: StorageLike | null = browserStorage(),
): Case | null {
  if (!storage) return null;
  const cases = listCases(storage);
  const index = cases.findIndex((c) => c.id === id);
  if (index === -1) return null;
  const updated: Case = { ...cases[index], ...patch, id, created_at: cases[index].created_at };
  cases[index] = updated;
  writeCases(storage, cases);
  return updated;
}

/** Delete a saved case. Returns true when it existed. */
export function deleteCase(id: string, storage: StorageLike | null = browserStorage()): boolean {
  if (!storage) return false;
  const cases = listCases(storage);
  const kept = cases.filter((c) => c.id !== id);
  if (kept.length === cases.length) return false;
  writeCases(storage, kept);
  return true;
}
