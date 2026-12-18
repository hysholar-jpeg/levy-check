// Check session: the hand-off from any input path to the result screen.
import { describe, expect, it } from "vitest";
import {
  buildPickDemand,
  createSession,
  createSessionStore,
  DEMAND_KINDS_FOR_TRADE,
  parseAmount,
  parseSession,
  SESSION_STORAGE_KEY,
  TRADES,
  type CheckSession,
  type SessionStorageLike,
} from "@/lib/check-session";
import { DEMAND_KINDS } from "@/lib/engine/schema";

function memoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
  } satisfies SessionStorageLike & { data: Map<string, string> };
}

const blocked = (): SessionStorageLike => {
  throw new Error("SecurityError");
};

function sampleSession(over: Partial<CheckSession> = {}): CheckSession {
  return createSession({
    demand: buildPickDemand({
      demand_kind: "daily_market_ticket",
      collector_type: "lg_official",
      amount_ngn: 200,
      frequency: "per_day",
      receipt: "yes",
      place_type: "market",
      lga: "Ilorin West",
    }),
    trade: "market_trader",
    demand_name: null,
    now: new Date(2026, 11, 18, 10, 30),
    ...over,
  });
}

describe("trade to demand kinds (BRIEF 4.2)", () => {
  const always = ["road_sticker", "checkpoint_levy", "other"];

  it("covers every trade", () => {
    expect(Object.keys(DEMAND_KINDS_FOR_TRADE).sort()).toEqual([...TRADES].sort());
  });

  it("follows the table, always plus road sticker, checkpoint and something else", () => {
    expect(DEMAND_KINDS_FOR_TRADE.market_trader).toEqual([
      "daily_market_ticket",
      "shop_fee",
      ...always,
    ]);
    expect(DEMAND_KINDS_FOR_TRADE.shop_owner).toEqual([
      "shop_fee",
      "property_rate",
      "user_charge",
      ...always,
    ]);
    expect(DEMAND_KINDS_FOR_TRADE.rider).toEqual([
      "transporter_ticket",
      "road_sticker",
      "checkpoint_levy",
      "association_pit",
      "other",
    ]);
    expect(DEMAND_KINDS_FOR_TRADE.bus_taxi).toEqual([
      "transporter_ticket",
      ...always,
    ]);
    expect(DEMAND_KINDS_FOR_TRADE.butcher).toEqual([
      "slaughter_slab_fee",
      "shop_fee",
      "daily_market_ticket",
      ...always,
    ]);
    expect(DEMAND_KINDS_FOR_TRADE.landlord).toEqual(["property_rate", ...always]);
  });

  it("gives 'other' every kind, ending with 'something else'", () => {
    expect(DEMAND_KINDS_FOR_TRADE.other).toEqual([...DEMAND_KINDS]);
    expect(DEMAND_KINDS_FOR_TRADE.other.at(-1)).toBe("other");
  });

  it("never repeats a kind", () => {
    for (const kinds of Object.values(DEMAND_KINDS_FOR_TRADE)) {
      expect(new Set(kinds).size).toBe(kinds.length);
    }
  });
});

describe("pick demand and session", () => {
  it("builds a Pick demand: source pick, confidence 1, nothing missing", () => {
    const d = buildPickDemand({
      demand_kind: "road_sticker",
      collector_type: "union_association",
      amount_ngn: 2000,
      frequency: null,
      receipt: null,
      place_type: null,
      lga: null,
    });
    expect(d).toEqual({
      demand_kind: "road_sticker",
      collector_type: "union_association",
      amount_ngn: 2000,
      frequency: null,
      receipt: null,
      place_type: null,
      lga: null,
      source: "pick",
      confidence: 1,
      missing_fields: [],
    });
  });

  it("dates the session with the local day, YYYY-MM-DD", () => {
    const s = sampleSession({});
    expect(s.date_iso).toBe("2026-12-18");
    expect(s.created_at).toBe(new Date(2026, 11, 18, 10, 30).toISOString());
  });

  it("trims the demand name and stores an empty one as null", () => {
    const base = {
      demand: buildPickDemand({
        demand_kind: "other",
        collector_type: "unknown_individual",
        amount_ngn: 1500,
        frequency: null,
        receipt: null,
        place_type: "market",
        lga: null,
      }),
      trade: "market_trader" as const,
      now: new Date(2026, 11, 18),
    };
    expect(createSession({ ...base, demand_name: "  security levy " }).demand_name).toBe(
      "security levy",
    );
    expect(createSession({ ...base, demand_name: "   " }).demand_name).toBeNull();
  });
});

describe("parseAmount", () => {
  it("keeps digits only and returns null when empty", () => {
    expect(parseAmount("1,500")).toBe(1500);
    expect(parseAmount(" 200 ")).toBe(200);
    expect(parseAmount("N2000")).toBe(2000);
    expect(parseAmount("")).toBeNull();
    expect(parseAmount("abc")).toBeNull();
  });

  it("rejects absurdly long numbers", () => {
    expect(parseAmount("9".repeat(16))).toBeNull();
  });
});

describe("session store (sessionStorage, injected)", () => {
  it("saves and loads the current session", () => {
    const storage = memoryStorage();
    const store = createSessionStore(() => storage);
    const s = sampleSession();
    expect(store.load()).toBeNull();
    store.save(s);
    expect(storage.data.has(SESSION_STORAGE_KEY)).toBe(true);
    expect(store.load()).toEqual(s);
    // A fresh store (new page load) reads the same session.
    expect(createSessionStore(() => storage).load()).toEqual(s);
  });

  it("returns the same object for the same saved value (stable snapshot)", () => {
    const storage = memoryStorage();
    const store = createSessionStore(() => storage);
    store.save(sampleSession());
    expect(store.load()).toBe(store.load());
  });

  it("still works for this visit when storage is blocked", () => {
    const store = createSessionStore(blocked);
    expect(store.load()).toBeNull();
    const s = sampleSession();
    store.save(s);
    expect(store.load()).toEqual(s);
  });

  it("still works when setItem throws (storage full)", () => {
    const store = createSessionStore(() => ({
      getItem: () => null,
      setItem: () => {
        throw new Error("QuotaExceededError");
      },
    }));
    const s = sampleSession();
    store.save(s);
    expect(store.load()).toEqual(s);
  });

  it("ignores broken or tampered saved data", () => {
    const bad = [
      "not json",
      "null",
      "[]",
      JSON.stringify({ ...sampleSession(), demand: { demand_kind: "free_money" } }),
      JSON.stringify({ ...sampleSession(), trade: "pilot" }),
      JSON.stringify({ ...sampleSession(), date_iso: "18/12/2026" }),
    ];
    for (const raw of bad) {
      const storage = memoryStorage({ [SESSION_STORAGE_KEY]: raw });
      expect(createSessionStore(() => storage).load(), raw).toBeNull();
    }
  });
});

describe("parseSession", () => {
  it("accepts a photo or text session with no trade", () => {
    const s: CheckSession = {
      ...sampleSession(),
      trade: null,
      demand: {
        ...sampleSession().demand,
        source: "photo",
        confidence: 0.3,
        demand_kind: null,
        missing_fields: ["demand_kind", "amount_ngn"],
      },
    };
    expect(parseSession(JSON.stringify(s))).toEqual(s);
  });

  it("rejects a confidence outside 0 to 1 and unknown missing fields", () => {
    const s = sampleSession();
    expect(parseSession(JSON.stringify({ ...s, demand: { ...s.demand, confidence: 2 } }))).toBeNull();
    expect(
      parseSession(JSON.stringify({ ...s, demand: { ...s.demand, missing_fields: ["name"] } })),
    ).toBeNull();
  });
});
