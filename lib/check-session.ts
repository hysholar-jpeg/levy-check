// The check session: the hand-off from any input path (Pick, photo, text) to
// the result screen. Pure functions plus a small store with the storage passed
// in, so it is unit-tested in Node. Kept in sessionStorage: it is gone when
// the tab closes. The store itself sends nothing to a server; only if the user
// taps Send report does the browser post the demand and date (never the typed
// name or the trade) to /api/report, which emails it to the reports desk.
import type { Demand, DemandField, DemandSource } from "./engine";
import type { DemandKind, Frequency, Register } from "./engine/schema";
// Plain arrays, not schema.ts: keeps Zod out of the browser bundle.
import { COLLECTOR_TYPES, DEMAND_KINDS, FREQUENCIES, PLACE_TYPES, RECEIPTS } from "./engine/vocab";

/**
 * Trades from the earlier Pick flow. Pick no longer asks for a trade, so new
 * sessions have trade null; the list stays so a session saved before still
 * reads, and complaint drafts can name a trade when one is known.
 */
export const TRADES = [
  "market_trader",
  "shop_owner",
  "rider",
  "bus_taxi",
  "butcher",
  "landlord",
  "other",
] as const;
export type Trade = (typeof TRADES)[number];

export interface CheckSession {
  demand: Demand;
  trade: Trade | null;
  /** What the user or ticket called it, e.g. "security levy". */
  demand_name: string | null;
  /** YYYY-MM-DD, the local day of the check. */
  date_iso: string;
  created_at: string;
}

export const SESSION_STORAGE_KEY = "levycheck.session";

/**
 * Pick step 1: every demand kind, most common first, "something else" last.
 * Pick asks only two things (what for, how much) so it is quick to use.
 */
export const PICK_KINDS: readonly DemandKind[] = [
  "daily_market_ticket",
  "shop_fee",
  "transporter_ticket",
  "road_sticker",
  "checkpoint_levy",
  "slaughter_slab_fee",
  "property_rate",
  "user_charge",
  "association_pit",
  "other",
];

export interface PickAnswers {
  demand_kind: DemandKind;
  /** null when the user does not know it or left it empty. */
  amount_ngn: number | null;
}

/**
 * A Pick-path demand. The user chose the kind, so confidence is 1. Pick does
 * not ask who asked, how often, receipt or place: those are null, and the
 * engine treats a null collector as unknown.
 */
export function buildPickDemand(a: PickAnswers): Demand {
  return {
    demand_kind: a.demand_kind,
    amount_ngn: a.amount_ngn,
    frequency: null,
    collector_type: null,
    place_type: null,
    receipt: null,
    lga: null,
    source: "pick",
    confidence: 1,
    missing_fields: [],
  };
}

/**
 * The name the user typed for "something else", trimmed. null for any other
 * kind or an empty box: then the kind's own label is shown.
 */
export function typedDemandName(kind: DemandKind, demandName: string): string | null {
  if (kind !== "other") return null;
  const name = demandName.trim();
  return name === "" ? null : name;
}

/** A frequency the register actually knows. */
export type KnownFrequency = Exclude<Frequency, "unknown">;

/**
 * Pick step 2 hint: how often our list says this kind is paid. Picks the rule
 * the way the engine does (a prohibition for the kind wins over a levy).
 * null for "something else", a banned collection, no rule, or an unknown
 * frequency: then the hint is not shown.
 */
export function listFrequencyFor(kind: DemandKind, register: Register): KnownFrequency | null {
  if (kind === "other") return null;
  const rules = register.rules.filter((r) => r.demand_kind === kind);
  if (rules.some((r) => r.type === "prohibition")) return null;
  const levy = rules.find((r) => r.type === "levy");
  if (!levy || levy.frequency === null || levy.frequency === "unknown") return null;
  return levy.frequency;
}

/** Local calendar day as YYYY-MM-DD. */
export function localDateIso(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function createSession(input: {
  demand: Demand;
  trade: Trade | null;
  demand_name: string | null;
  now?: Date;
}): CheckSession {
  const now = input.now ?? new Date();
  const name = input.demand_name?.trim() ?? "";
  return {
    demand: input.demand,
    trade: input.trade,
    demand_name: name === "" ? null : name,
    date_iso: localDateIso(now),
    created_at: now.toISOString(),
  };
}

/** Amount typed by the user: digits only; empty means "not given". */
export function parseAmount(text: string): number | null {
  const digits = text.replace(/\D/g, "");
  if (digits === "" || digits.length > 12) return null;
  return Number(digits);
}

// ---------- validation of saved data (no Zod in the browser bundle) ----------

const DEMAND_FIELDS: readonly DemandField[] = [
  "demand_kind",
  "amount_ngn",
  "frequency",
  "collector_type",
  "receipt",
];
const SOURCES: readonly DemandSource[] = ["pick", "photo", "text"];

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const oneOfOrNull = (list: readonly string[], v: unknown) =>
  v === null || (typeof v === "string" && list.includes(v));
const stringOrNull = (v: unknown) => v === null || typeof v === "string";

/** A demand that matches the vocabulary exactly. Also used by POST /api/report. */
export function isDemand(v: unknown): v is Demand {
  if (!isObj(v)) return false;
  return (
    oneOfOrNull(DEMAND_KINDS, v.demand_kind) &&
    (v.amount_ngn === null ||
      (typeof v.amount_ngn === "number" && Number.isFinite(v.amount_ngn) && v.amount_ngn >= 0)) &&
    oneOfOrNull(FREQUENCIES, v.frequency) &&
    oneOfOrNull(COLLECTOR_TYPES, v.collector_type) &&
    oneOfOrNull(PLACE_TYPES, v.place_type) &&
    oneOfOrNull(RECEIPTS, v.receipt) &&
    stringOrNull(v.lga) &&
    typeof v.source === "string" &&
    SOURCES.includes(v.source as DemandSource) &&
    typeof v.confidence === "number" &&
    v.confidence >= 0 &&
    v.confidence <= 1 &&
    Array.isArray(v.missing_fields) &&
    v.missing_fields.every((f) => DEMAND_FIELDS.includes(f as DemandField))
  );
}

/** Parse a saved session; anything broken or unexpected gives null. */
export function parseSession(raw: string | null): CheckSession | null {
  if (raw === null) return null;
  let v: unknown;
  try {
    v = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isObj(v)) return null;
  const ok =
    isDemand(v.demand) &&
    oneOfOrNull(TRADES, v.trade) &&
    stringOrNull(v.demand_name) &&
    typeof v.date_iso === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(v.date_iso) &&
    typeof v.created_at === "string";
  if (!ok) return null;
  return {
    demand: v.demand as Demand,
    trade: v.trade as Trade | null,
    demand_name: v.demand_name as string | null,
    date_iso: v.date_iso as string,
    created_at: v.created_at as string,
  };
}

// ---------- store ----------

export type SessionStorageLike = Pick<Storage, "getItem" | "setItem">;

export interface SessionStore {
  save(session: CheckSession): void;
  /** The current session, or null. Same object while the saved value is unchanged. */
  load(): CheckSession | null;
}

/**
 * `getStorage` may throw (blocked storage in some private modes). Then the
 * session is kept in memory for this visit, so the result screen still works
 * after an in-app navigation.
 */
export function createSessionStore(getStorage: () => SessionStorageLike): SessionStore {
  let memory: string | null = null;
  let cache: { raw: string | null; session: CheckSession | null } | null = null;

  const readRaw = (): string | null => {
    try {
      return getStorage().getItem(SESSION_STORAGE_KEY) ?? memory;
    } catch {
      return memory;
    }
  };

  return {
    save(session) {
      const raw = JSON.stringify(session);
      memory = raw;
      try {
        getStorage().setItem(SESSION_STORAGE_KEY, raw);
      } catch {
        // Kept in memory for this visit.
      }
    },
    load() {
      const raw = readRaw();
      if (cache && cache.raw === raw) return cache.session;
      cache = { raw, session: parseSession(raw) };
      return cache.session;
    },
  };
}

// ---------- browser wrapper ----------

let browserStore: SessionStore | null = null;

/** The session store backed by window.sessionStorage. Call only in the browser. */
export function getBrowserSessionStore(): SessionStore {
  browserStore ??= createSessionStore(() => window.sessionStorage);
  return browserStore;
}
