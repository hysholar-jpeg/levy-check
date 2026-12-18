// Check session: the hand-off from any input path to the result screen.
import { describe, expect, it } from "vitest";
import {
  buildPickDemand,
  createSession,
  createSessionStore,
  listFrequencyFor,
  parseAmount,
  typedDemandName,
  parseSession,
  PICK_KINDS,
  SESSION_STORAGE_KEY,
  type CheckSession,
  type SessionStorageLike,
} from "@/lib/check-session";
import { evaluate } from "@/lib/engine";
import { REGISTER } from "@/lib/engine/data";
import { DEMAND_KINDS, type Register, type RegisterRule } from "@/lib/engine/schema";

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
    demand: buildPickDemand({ demand_kind: "daily_market_ticket", amount_ngn: 200 }),
    trade: null,
    demand_name: null,
    now: new Date(2026, 11, 18, 10, 30),
    ...over,
  });
}

describe("Pick step 1: what were you asked to pay for?", () => {
  it("lists every demand kind once, most common first, 'something else' last", () => {
    expect(PICK_KINDS).toEqual([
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
    ]);
    expect([...PICK_KINDS].sort()).toEqual([...DEMAND_KINDS].sort());
  });
});

describe("Pick step 2: 'For:' shows what was chosen", () => {
  it("uses the typed name for 'something else', trimmed", () => {
    expect(typedDemandName("other", "  security levy ")).toBe("security levy");
  });

  it("falls back to the kind label when nothing was typed", () => {
    expect(typedDemandName("other", "")).toBeNull();
    expect(typedDemandName("other", "   ")).toBeNull();
  });

  it("ignores a name left over from 'something else' when another kind is chosen", () => {
    expect(typedDemandName("shop_fee", "security levy")).toBeNull();
  });
});

describe("Pick step 2: how often our list says it is paid", () => {
  it("gives the frequency of the matching levy in the register", () => {
    expect(listFrequencyFor("daily_market_ticket", REGISTER)).toBe("per_day");
    expect(listFrequencyFor("shop_fee", REGISTER)).toBe("per_year");
    expect(listFrequencyFor("slaughter_slab_fee", REGISTER)).toBe("once");
    expect(listFrequencyFor("transporter_ticket", REGISTER)).toBe("per_day");
  });

  it("property rate follows the register (L-PROP)", () => {
    const rule = REGISTER.rules.find((r) => r.id === "L-PROP");
    const listed = rule?.type === "levy" && rule.frequency !== "unknown" ? rule.frequency : null;
    expect(listFrequencyFor("property_rate", REGISTER)).toBe(listed);
  });

  it("no hint when the frequency is unknown (user charge)", () => {
    expect(listFrequencyFor("user_charge", REGISTER)).toBeNull();
  });

  it("no hint for banned collections or 'something else'", () => {
    expect(listFrequencyFor("road_sticker", REGISTER)).toBeNull();
    expect(listFrequencyFor("checkpoint_levy", REGISTER)).toBeNull();
    expect(listFrequencyFor("association_pit", REGISTER)).toBeNull();
    expect(listFrequencyFor("other", REGISTER)).toBeNull();
  });

  it("follows the engine: a prohibition for the kind wins over a levy", () => {
    const levy = REGISTER.rules.find((r) => r.id === "L-DT") as RegisterRule;
    const ban = REGISTER.rules.find((r) => r.id === "B-STICK") as RegisterRule;
    const register: Register = {
      ...REGISTER,
      rules: [levy, { ...ban, demand_kind: "daily_market_ticket" } as RegisterRule],
    };
    expect(listFrequencyFor("daily_market_ticket", register)).toBeNull();
  });

  it("no hint for a kind with no rule, or a register frequency of 'unknown'", () => {
    const levy = REGISTER.rules.find((r) => r.id === "L-SHOP") as RegisterRule;
    expect(listFrequencyFor("shop_fee", { ...REGISTER, rules: [] })).toBeNull();
    const unknown = { ...levy, frequency: "unknown" } as RegisterRule;
    expect(listFrequencyFor("shop_fee", { ...REGISTER, rules: [unknown] })).toBeNull();
  });
});

describe("pick demand and session", () => {
  it("builds a Pick demand from two answers: kind and amount, everything else null", () => {
    const d = buildPickDemand({ demand_kind: "road_sticker", amount_ngn: 2000 });
    expect(d).toEqual({
      demand_kind: "road_sticker",
      collector_type: null,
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

  it("keeps a null amount when the user does not know it", () => {
    const d = buildPickDemand({ demand_kind: "property_rate", amount_ngn: null });
    expect(d.amount_ngn).toBeNull();
    expect(d.missing_fields).toEqual([]);
  });

  it("dates the session with the local day, YYYY-MM-DD", () => {
    const s = sampleSession({});
    expect(s.date_iso).toBe("2026-12-18");
    expect(s.created_at).toBe(new Date(2026, 11, 18, 10, 30).toISOString());
  });

  it("trims the demand name and stores an empty one as null", () => {
    const base = {
      demand: buildPickDemand({ demand_kind: "other", amount_ngn: 1500 }),
      trade: null,
      now: new Date(2026, 11, 18),
    };
    expect(createSession({ ...base, demand_name: "  security levy " }).demand_name).toBe(
      "security levy",
    );
    expect(createSession({ ...base, demand_name: "   " }).demand_name).toBeNull();
  });
});

describe("two-question Pick demands through the engine (BRIEF 11 cases)", () => {
  const check = (demand_kind: Parameters<typeof buildPickDemand>[0]["demand_kind"], amount_ngn: number | null) =>
    evaluate(buildPickDemand({ demand_kind, amount_ngn }), REGISTER);
  const offices = (v: ReturnType<typeof check>) => v.authorities.map((a) => a.id);

  it("T01 daily market ticket N200: approved, L-DT", () => {
    const v = check("daily_market_ticket", 200);
    expect(v.status).toBe("APPROVED");
    expect(v.rule?.id).toBe("L-DT");
  });

  it("T02 daily market ticket N1,000: amount differs; KW-IRS or LG if named, then Tax Ombud", () => {
    const v = check("daily_market_ticket", 1000);
    expect(v.status).toBe("AMOUNT_DIFFERS");
    expect(offices(v)).toEqual(["A-KWIRS", "A-LG", "A-OMBUD"]);
  });

  it("T03 transport ticket N300: approved, L-TRANS", () => {
    const v = check("transporter_ticket", 300);
    expect(v.status).toBe("APPROVED");
    expect(v.rule?.id).toBe("L-TRANS");
  });

  it("T04 road sticker N2,000: prohibited, B-STICK; Tax Ombud, Police, KW-IRS", () => {
    const v = check("road_sticker", 2000);
    expect(v.status).toBe("PROHIBITED");
    expect(v.rule?.id).toBe("B-STICK");
    expect(offices(v)).toEqual(["A-OMBUD", "A-POLICE", "A-KWIRS"]);
  });

  it("T05 checkpoint N500: prohibited, B-CHECK", () => {
    const v = check("checkpoint_levy", 500);
    expect(v.status).toBe("PROHIBITED");
    expect(v.rule?.id).toBe("B-CHECK");
  });

  it("T06 income tax through a union, amount not known: prohibited, B-PIT", () => {
    const v = check("association_pit", null);
    expect(v.status).toBe("PROHIBITED");
    expect(v.rule?.id).toBe("B-PIT");
  });

  it("T07 something else N1,500: not on the list", () => {
    expect(check("other", 1500).status).toBe("NOT_ON_LIST");
  });

  it("T08 property rate, amount not known: approved, rate unknown; ask for the demand notice", () => {
    const v = check("property_rate", null);
    expect(v.status).toBe("APPROVED_RATE_UNKNOWN");
    expect(v.flags).toContain("collector_unclear");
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

  it("still reads a session saved before the two-question flow (with a trade)", () => {
    const s: CheckSession = { ...sampleSession(), trade: "market_trader" };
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
