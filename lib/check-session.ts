// The check session: the hand-off from any input path (Pick, photo, text) to
// the result screen. Pure functions plus a small store with the storage passed
// in, so it is unit-tested in Node. Kept in sessionStorage: it is gone when
// the tab closes, and nothing is sent to a server.
import type { Demand, DemandField, DemandSource } from "./engine";
import type {
  CollectorType,
  DemandKind,
  Frequency,
  PlaceType,
  Receipt,
} from "./engine/schema";
// Plain arrays, not schema.ts: keeps Zod out of the browser bundle.
import { COLLECTOR_TYPES, DEMAND_KINDS, FREQUENCIES, PLACE_TYPES, RECEIPTS } from "./engine/vocab";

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

/** Offered to every trade, after the trade's own kinds (BRIEF 4.2). */
const ALWAYS: readonly DemandKind[] = ["road_sticker", "checkpoint_levy", "other"];

const TRADE_TABLE: Record<Exclude<Trade, "other">, readonly DemandKind[]> = {
  market_trader: ["daily_market_ticket", "shop_fee"],
  shop_owner: ["shop_fee", "property_rate", "user_charge"],
  rider: ["transporter_ticket", "road_sticker", "checkpoint_levy", "association_pit"],
  bus_taxi: ["transporter_ticket", "road_sticker", "checkpoint_levy"],
  butcher: ["slaughter_slab_fee", "shop_fee", "daily_market_ticket"],
  landlord: ["property_rate"],
};

const withAlways = (kinds: readonly DemandKind[]): readonly DemandKind[] => [
  ...new Set([...kinds, ...ALWAYS]),
];

/** Demand kinds offered in Pick step 2, by trade (BRIEF 4.2 table). */
export const DEMAND_KINDS_FOR_TRADE: Record<Trade, readonly DemandKind[]> = {
  market_trader: withAlways(TRADE_TABLE.market_trader),
  shop_owner: withAlways(TRADE_TABLE.shop_owner),
  rider: withAlways(TRADE_TABLE.rider),
  bus_taxi: withAlways(TRADE_TABLE.bus_taxi),
  butcher: withAlways(TRADE_TABLE.butcher),
  landlord: withAlways(TRADE_TABLE.landlord),
  other: DEMAND_KINDS,
};

/** Kwara's 16 Local Government Areas (BRIEF 4.2). */
export const KWARA_LGAS = [
  "Asa",
  "Baruten",
  "Edu",
  "Ekiti",
  "Ifelodun",
  "Ilorin East",
  "Ilorin South",
  "Ilorin West",
  "Irepodun",
  "Isin",
  "Kaiama",
  "Moro",
  "Offa",
  "Oke Ero",
  "Oyun",
  "Patigi",
] as const;

export interface PickAnswers {
  demand_kind: DemandKind;
  collector_type: CollectorType;
  amount_ngn: number | null;
  frequency: Frequency | null;
  receipt: Receipt | null;
  place_type: PlaceType | null;
  lga: string | null;
}

/** A Pick-path demand: the user chose every field, so confidence is 1. */
export function buildPickDemand(a: PickAnswers): Demand {
  return {
    demand_kind: a.demand_kind,
    amount_ngn: a.amount_ngn,
    frequency: a.frequency,
    collector_type: a.collector_type,
    place_type: a.place_type,
    receipt: a.receipt,
    lga: a.lga,
    source: "pick",
    confidence: 1,
    missing_fields: [],
  };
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
