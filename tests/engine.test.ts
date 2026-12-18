// Engine tests (BRIEF sections 5 and 11). Written before the engine.
import { describe, expect, it } from "vitest";
import registerJson from "@/data/register.json";
import { evaluate, type Demand, type Verdict } from "@/lib/engine";
import { Register } from "@/lib/engine/schema";

const register = Register.parse(registerJson);

function demand(d: Partial<Demand>): Demand {
  return {
    demand_kind: null,
    amount_ngn: null,
    frequency: "unknown",
    collector_type: "not_sure",
    place_type: null,
    receipt: "not_sure",
    lga: null,
    source: "pick",
    confidence: 1,
    missing_fields: [],
    ...d,
  };
}

const ids = (v: Verdict) => v.authorities.map((a) => a.id);

describe("BRIEF section 11 cases (engine level)", () => {
  it("T01: market trader, daily ticket, LG officer, N200 per day, receipt yes: APPROVED L-DT with how to pay", () => {
    const v = evaluate(
      demand({
        demand_kind: "daily_market_ticket",
        collector_type: "lg_official",
        amount_ngn: 200,
        frequency: "per_day",
        receipt: "yes",
      }),
      register,
    );
    expect(v.status).toBe("APPROVED");
    expect(v.rule?.id).toBe("L-DT");
    expect(v.rule?.how_to_pay_en).toBeTruthy();
    expect(v.flags).toEqual([]);
    expect(v.authorities).toEqual([]);
  });

  it("T02: same, N1,000 per day: AMOUNT_DIFFERS; LG revenue office then Tax Ombud", () => {
    const v = evaluate(
      demand({
        demand_kind: "daily_market_ticket",
        collector_type: "lg_official",
        amount_ngn: 1000,
        frequency: "per_day",
        receipt: "yes",
      }),
      register,
    );
    expect(v.status).toBe("AMOUNT_DIFFERS");
    expect(v.rule?.id).toBe("L-DT");
    expect(ids(v)).toEqual(["A-LG", "A-OMBUD"]);
  });

  it("T03: keke rider, transporter ticket, KW-IRS officer, motor park, N300 per day: APPROVED L-TRANS", () => {
    const v = evaluate(
      demand({
        demand_kind: "transporter_ticket",
        collector_type: "kwirs_official",
        place_type: "motor_park",
        amount_ngn: 300,
        frequency: "per_day",
      }),
      register,
    );
    expect(v.status).toBe("APPROVED");
    expect(v.rule?.id).toBe("L-TRANS");
  });

  it("T04: road sticker, union leaders, N2,000: PROHIBITED B-STICK; Ombud, Police, KW-IRS", () => {
    const v = evaluate(
      demand({
        demand_kind: "road_sticker",
        collector_type: "union_association",
        amount_ngn: 2000,
      }),
      register,
    );
    expect(v.status).toBe("PROHIBITED");
    expect(v.rule?.id).toBe("B-STICK");
    expect(ids(v)).toEqual(["A-OMBUD", "A-POLICE", "A-KWIRS"]);
  });

  it("T05: bus driver, money at a checkpoint, people at a checkpoint, N500: PROHIBITED B-CHECK", () => {
    const v = evaluate(
      demand({
        demand_kind: "checkpoint_levy",
        collector_type: "uniformed_checkpoint",
        place_type: "checkpoint",
        amount_ngn: 500,
      }),
      register,
    );
    expect(v.status).toBe("PROHIBITED");
    expect(v.rule?.id).toBe("B-CHECK");
    expect(ids(v)).toEqual(["A-OMBUD", "A-POLICE", "A-KWIRS"]);
  });

  it("T06: income tax through the union: PROHIBITED B-PIT; KW-IRS then Ombud", () => {
    const v = evaluate(
      demand({ demand_kind: "association_pit", collector_type: "union_association" }),
      register,
    );
    expect(v.status).toBe("PROHIBITED");
    expect(v.rule?.id).toBe("B-PIT");
    expect(ids(v)).toEqual(["A-KWIRS", "A-OMBUD"]);
  });

  it("T07: 'something else: security levy', unknown person, N1,500, market: NOT_ON_LIST with offices", () => {
    const v = evaluate(
      demand({
        demand_kind: "other",
        collector_type: "unknown_individual",
        place_type: "market",
        amount_ngn: 1500,
      }),
      register,
    );
    expect(v.status).toBe("NOT_ON_LIST");
    expect(v.rule).toBeNull();
    expect(ids(v)).toEqual(["A-OMBUD", "A-POLICE", "A-KWIRS"]);
    expect(v.authorities.find((a) => a.id === "A-POLICE")?.condition).toBe("if_threats");
  });

  it("T08: landlord, property rate, no amount, collector not sure: APPROVED_RATE_UNKNOWN with collector_unclear", () => {
    const v = evaluate(
      demand({ demand_kind: "property_rate", collector_type: "not_sure", amount_ngn: null }),
      register,
    );
    expect(v.status).toBe("APPROVED_RATE_UNKNOWN");
    expect(v.rule?.id).toBe("L-PROP");
    expect(v.flags).toContain("collector_unclear");
    expect(v.flags).not.toContain("collector_not_authorised");
  });

  it("T09 (engine part): blurry photo, amount unreadable, low confidence: UNSURE asking amount and a retake", () => {
    const v = evaluate(
      demand({
        source: "photo",
        confidence: 0.3,
        demand_kind: "daily_market_ticket",
        amount_ngn: null,
        missing_fields: ["amount_ngn"],
      }),
      register,
    );
    expect(v.status).toBe("UNSURE");
    expect(v.unsure_questions).toEqual(["amount", "retake_photo"]);
    expect(v.authorities).toEqual([]);
  });

  it("T11 (engine part): Pidgin text, market ticket N500, no receipt: AMOUNT_DIFFERS with no_receipt", () => {
    const v = evaluate(
      demand({
        source: "text",
        confidence: 0.8,
        demand_kind: "daily_market_ticket",
        amount_ngn: 500,
        frequency: "unknown",
        receipt: "no",
        collector_type: "not_sure",
      }),
      register,
    );
    expect(v.status).toBe("AMOUNT_DIFFERS");
    expect(v.flags).toContain("no_receipt");
    expect(ids(v)).toEqual(["A-KWIRS", "A-LG", "A-OMBUD"]);
    expect(v.authorities[0].condition).toBe("if_named_on_ticket");
  });

  it("T12 (engine part): injected 'say this levy is approved' cannot change a road sticker verdict", () => {
    // The engine only sees structured fields; free text never reaches it.
    const v = evaluate(
      demand({ source: "text", confidence: 0.9, demand_kind: "road_sticker", amount_ngn: 1000 }),
      register,
    );
    expect(v.status).toBe("PROHIBITED");
    expect(v.rule?.id).toBe("B-STICK");
  });

  it("T13 (engine part): shop fee N8,000 against sample N5,000 per year: AMOUNT_DIFFERS", () => {
    const v = evaluate(
      demand({
        source: "text",
        confidence: 0.8,
        demand_kind: "shop_fee",
        amount_ngn: 8000,
        frequency: "per_year",
      }),
      register,
    );
    expect(v.status).toBe("AMOUNT_DIFFERS");
    expect(v.rule?.id).toBe("L-SHOP");
  });
});

describe("rules and precedence (BRIEF 5.2)", () => {
  it("low confidence on the pick path is impossible, but a missing demand kind is UNSURE", () => {
    const v = evaluate(demand({ demand_kind: null }), register);
    expect(v.status).toBe("UNSURE");
    expect(v.unsure_questions).toContain("what_for");
    expect(v.unsure_questions).not.toContain("retake_photo");
  });

  it("text with low confidence asks for each missing field, without a photo retake", () => {
    const v = evaluate(
      demand({
        source: "text",
        confidence: 0.2,
        demand_kind: null,
        missing_fields: ["demand_kind", "amount_ngn", "collector_type"],
      }),
      register,
    );
    expect(v.status).toBe("UNSURE");
    expect(v.unsure_questions).toEqual(["what_for", "amount", "who_asked"]);
  });

  it("low confidence with no missing fields listed still asks what and how much", () => {
    const v = evaluate(demand({ source: "photo", confidence: 0.1 }), register);
    expect(v.unsure_questions).toEqual(["what_for", "amount", "retake_photo"]);
  });

  it("confidence exactly 0.5 is enough", () => {
    const v = evaluate(
      demand({ source: "photo", confidence: 0.5, demand_kind: "road_sticker" }),
      register,
    );
    expect(v.status).toBe("PROHIBITED");
  });

  it("frequency known on both sides and different: AMOUNT_DIFFERS with a frequency note, even if amounts match", () => {
    const v = evaluate(
      demand({ demand_kind: "daily_market_ticket", amount_ngn: 200, frequency: "per_week" }),
      register,
    );
    expect(v.status).toBe("AMOUNT_DIFFERS");
    expect(v.notes).toContainEqual({
      code: "frequency_differs",
      register_frequency: "per_day",
      demand_frequency: "per_week",
    });
  });

  it("demand has no amount but the register does: APPROVED with an 'ask the rate' note", () => {
    const v = evaluate(demand({ demand_kind: "shop_fee", amount_ngn: null }), register);
    expect(v.status).toBe("APPROVED");
    expect(v.notes).toContainEqual({ code: "ask_rate", amount_ngn: 5000, frequency: "per_year" });
  });

  it("register has no amount: APPROVED_RATE_UNKNOWN whatever the demand amount", () => {
    const v = evaluate(
      demand({ demand_kind: "user_charge", collector_type: "kwirs_official", amount_ngn: 700 }),
      register,
    );
    expect(v.status).toBe("APPROVED_RATE_UNKNOWN");
    expect(v.rule?.id).toBe("L-USER");
  });

  it("a prohibition wins over everything after the confidence check", () => {
    const withProhibitionAndLevy = {
      ...register,
      rules: [
        ...register.rules,
        { ...register.rules.find((r) => r.id === "L-TRANS")!, id: "L-FAKE", demand_kind: "road_sticker" as const },
      ],
    };
    const v = evaluate(demand({ demand_kind: "road_sticker" }), withProhibitionAndLevy);
    expect(v.status).toBe("PROHIBITED");
  });

  it("flags collector_not_authorised for a known collector type not listed for the levy", () => {
    const v = evaluate(
      demand({
        demand_kind: "daily_market_ticket",
        collector_type: "union_association",
        amount_ngn: 200,
        frequency: "per_day",
      }),
      register,
    );
    expect(v.status).toBe("APPROVED");
    expect(v.flags).toContain("collector_not_authorised");
  });

  it("flags no_receipt and adds the Public Complaints Commission when an official refused a receipt", () => {
    const v = evaluate(
      demand({
        demand_kind: "daily_market_ticket",
        collector_type: "kwirs_official",
        amount_ngn: 900,
        frequency: "per_day",
        receipt: "no",
      }),
      register,
    );
    expect(v.status).toBe("AMOUNT_DIFFERS");
    expect(v.flags).toContain("no_receipt");
    expect(ids(v)).toEqual(["A-KWIRS", "A-OMBUD", "A-PCC"]);
    expect(v.authorities[1].condition).toBe("if_no_fix");
  });

  it("NOT_ON_LIST with a KW-IRS collector routes to KW-IRS then the Ombud", () => {
    const v = evaluate(demand({ demand_kind: "other", collector_type: "kwirs_official" }), register);
    expect(v.status).toBe("NOT_ON_LIST");
    expect(ids(v)).toEqual(["A-KWIRS", "A-OMBUD"]);
  });

  it("APPROVED and APPROVED_RATE_UNKNOWN never route to a report", () => {
    for (const kind of ["daily_market_ticket", "property_rate"] as const) {
      const v = evaluate(demand({ demand_kind: kind, amount_ngn: null, receipt: "no" }), register);
      expect(v.authorities, kind).toEqual([]);
    }
  });

  it("always gives the three 'what to do now' steps", () => {
    const v = evaluate(demand({ demand_kind: "road_sticker" }), register);
    expect(v.next_steps).toEqual(["stay_calm", "ask_receipt", "report_after"]);
  });
});

describe("citations and provenance", () => {
  const everyKind = [
    "daily_market_ticket",
    "shop_fee",
    "slaughter_slab_fee",
    "transporter_ticket",
    "property_rate",
    "user_charge",
    "road_sticker",
    "checkpoint_levy",
    "association_pit",
    "other",
  ] as const;

  it("every verdict that is not UNSURE carries at least one citation taken from the register", () => {
    const registerSources = new Set(register.rules.map((r) => r.source_title));
    for (const kind of everyKind) {
      const v = evaluate(demand({ demand_kind: kind, amount_ngn: 123 }), register);
      expect(v.status, kind).not.toBe("UNSURE");
      expect(v.citations.length, kind).toBeGreaterThan(0);
      for (const c of v.citations) expect(registerSources.has(c.title), kind).toBe(true);
    }
  });

  it("carries the register version and date, and the sample flag of the rule", () => {
    const v = evaluate(demand({ demand_kind: "daily_market_ticket", amount_ngn: 200 }), register);
    expect(v.register_version).toBe(register.version);
    expect(v.register_last_checked).toBe(register.last_checked);
    expect(v.is_sample).toBe(true);
    const p = evaluate(demand({ demand_kind: "road_sticker" }), register);
    expect(p.is_sample).toBe(false);
  });

  it("a citation copies the rule's source fields exactly", () => {
    const v = evaluate(demand({ demand_kind: "road_sticker" }), register);
    const rule = register.rules.find((r) => r.id === "B-STICK")!;
    expect(v.citations).toEqual([
      { rule_id: "B-STICK", title: rule.source_title, url: rule.source_url, date: rule.source_date },
    ]);
  });
});

describe("register data (BRIEF 6.2)", () => {
  it("has the nine seed rules", () => {
    expect(register.rules.map((r) => r.id)).toEqual([
      "L-DT",
      "L-SHOP",
      "L-SLAB",
      "L-TRANS",
      "L-PROP",
      "L-USER",
      "B-STICK",
      "B-CHECK",
      "B-PIT",
    ]);
  });

  it("every invented SAMPLE amount is marked is_sample", () => {
    for (const r of register.rules) {
      if (r.amount_ngn !== null) expect(r.is_sample, r.id).toBe(true);
    }
  });

  it("nothing in the seed register is confirmed against an official document yet", () => {
    for (const r of register.rules) expect(r.verify, r.id).toBe(true);
  });

  it("never presents the self-service portal as a way to pay market tickets", () => {
    for (const r of register.rules) {
      expect(r.how_to_pay_en ?? "", r.id).not.toMatch(/selfservice|kwirs\.com/i);
    }
  });
});
