// The "sent receipt": what the confirmation page (/report/sent) shows after
// Send report worked. Written once by the Report screen, read by the page.
// Kept in sessionStorage, so it is gone when the tab closes.
//
// It holds ONLY these 9 fields: the reference number, the send time, where it
// went, the office, the verdict status and rule, the demand kind and amount,
// and the id of the case saved in My Cases. No typed demand name, no free text
// and no contact details. Pure functions plus a small store with the storage
// passed in, so it is unit-tested in Node.
import type { AuthorityId, Demand, Status, Verdict } from "./engine";
import type { DemandKind } from "./engine/schema";
import { DEMAND_KINDS } from "./engine/vocab";
import { REPORTABLE_STATUSES } from "./report-email";
import { isReportRef } from "./report-ref";
import type { SendOutcome } from "./report-status";

export const SENT_RECEIPT_KEY = "levycheck.sent";

export interface SentReceipt {
  /** LC-YYMMDD-XXXX, or null when the server gave none. */
  ref: string | null;
  /** ISO time the answer came back. */
  sent_at: string;
  to: "office" | "inbox";
  authority_id: AuthorityId;
  status: Status;
  rule_id: string | null;
  demand_kind: DemandKind | null;
  amount_ngn: number | null;
  /** The case in My Cases, or null when it could not be saved on this phone. */
  case_id: string | null;
}

const AUTHORITY_IDS: readonly AuthorityId[] = ["A-KWIRS", "A-OMBUD", "A-LG", "A-PCC", "A-POLICE"];
const ISO_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;

/** The receipt for a report that was sent. Takes only the fields it keeps. */
export function makeSentReceipt(input: {
  outcome: Extract<SendOutcome, { kind: "sent" }>;
  /** The office the report was addressed to. */
  authorityId: AuthorityId;
  verdict: Pick<Verdict, "status" | "rule">;
  demand: Pick<Demand, "demand_kind" | "amount_ngn">;
  caseId: string | null;
  sentAt: Date;
}): SentReceipt {
  return {
    ref: input.outcome.ref,
    sent_at: input.sentAt.toISOString(),
    to: input.outcome.to,
    authority_id: input.authorityId,
    status: input.verdict.status,
    rule_id: input.verdict.rule?.id ?? null,
    demand_kind: input.demand.demand_kind,
    amount_ngn: input.demand.amount_ngn,
    case_id: input.caseId,
  };
}

/** The 9 fields as JSON, in a fixed order. */
export function serializeSentReceipt(r: SentReceipt): string {
  const only: SentReceipt = {
    ref: r.ref,
    sent_at: r.sent_at,
    to: r.to,
    authority_id: r.authority_id,
    status: r.status,
    rule_id: r.rule_id,
    demand_kind: r.demand_kind,
    amount_ngn: r.amount_ngn,
    case_id: r.case_id,
  };
  return JSON.stringify(only);
}

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const stringOrNull = (v: unknown): v is string | null => v === null || typeof v === "string";

/** A saved receipt, or null when it is missing, broken or has a wrong field. Extra keys are dropped. */
export function parseSentReceipt(raw: string | null): SentReceipt | null {
  if (raw === null) return null;
  let v: unknown;
  try {
    v = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isObj(v)) return null;
  const ok =
    (v.ref === null || isReportRef(v.ref)) &&
    typeof v.sent_at === "string" &&
    ISO_TIME.test(v.sent_at) &&
    !Number.isNaN(Date.parse(v.sent_at)) &&
    (v.to === "office" || v.to === "inbox") &&
    AUTHORITY_IDS.includes(v.authority_id as AuthorityId) &&
    REPORTABLE_STATUSES.includes(v.status as Status) &&
    stringOrNull(v.rule_id) &&
    (v.demand_kind === null || DEMAND_KINDS.includes(v.demand_kind as DemandKind)) &&
    (v.amount_ngn === null ||
      (typeof v.amount_ngn === "number" && Number.isFinite(v.amount_ngn) && v.amount_ngn >= 0)) &&
    stringOrNull(v.case_id);
  if (!ok) return null;
  return {
    ref: v.ref as string | null,
    sent_at: v.sent_at as string,
    to: v.to as "office" | "inbox",
    authority_id: v.authority_id as AuthorityId,
    status: v.status as Status,
    rule_id: v.rule_id as string | null,
    demand_kind: v.demand_kind as DemandKind | null,
    amount_ngn: v.amount_ngn as number | null,
    case_id: v.case_id as string | null,
  };
}

// ---------- store ----------

export type SentStorageLike = Pick<Storage, "getItem" | "setItem">;

export interface SentStore {
  save(receipt: SentReceipt): void;
  /** The saved receipt, or null. Same object while the saved value is unchanged. */
  load(): SentReceipt | null;
  /**
   * Called after every save. Next.js keeps the confirmation page in memory
   * (hidden) after you leave it, so it must hear about the next report.
   */
  subscribe(onChange: () => void): () => void;
}

/**
 * `getStorage` may throw (blocked storage in some private modes). Then the
 * receipt is kept in memory for this visit, so the confirmation page still
 * shows after the in-app navigation from the Report screen.
 */
export function createSentStore(getStorage: () => SentStorageLike): SentStore {
  let memory: string | null = null;
  let cache: { raw: string | null; receipt: SentReceipt | null } | null = null;
  const listeners = new Set<() => void>();

  const readRaw = (): string | null => {
    try {
      return getStorage().getItem(SENT_RECEIPT_KEY) ?? memory;
    } catch {
      return memory;
    }
  };

  return {
    save(receipt) {
      const raw = serializeSentReceipt(receipt);
      memory = raw;
      try {
        getStorage().setItem(SENT_RECEIPT_KEY, raw);
      } catch {
        // Kept in memory for this visit.
      }
      listeners.forEach((fn) => fn());
    },
    load() {
      const raw = readRaw();
      if (cache && cache.raw === raw) return cache.receipt;
      cache = { raw, receipt: parseSentReceipt(raw) };
      return cache.receipt;
    },
    subscribe(onChange) {
      listeners.add(onChange);
      return () => {
        listeners.delete(onChange);
      };
    },
  };
}

let browserStore: SentStore | null = null;

/** The receipt store backed by window.sessionStorage. Call only in the browser. */
export function getBrowserSentStore(): SentStore {
  browserStore ??= createSentStore(() => window.sessionStorage);
  return browserStore;
}
