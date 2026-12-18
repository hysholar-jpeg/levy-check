import { describe, expect, it } from "vitest";
import { evaluate, type Demand } from "@/lib/engine";
import { REGISTER } from "@/lib/engine/data";
import { toCheckInput, type Extract } from "@/lib/extract";
import {
  buildScanDemand,
  fieldsFromDemand,
  parseExtractAnswer,
  type ScanFieldName,
} from "@/lib/scan";
import { registerSources } from "@/lib/sources";

const extract = (over: Partial<Extract> = {}): Extract => ({
  is_levy_document: true,
  demand_kind: "daily_market_ticket",
  demand_name_as_written: "Market ticket",
  amount_ngn: 500,
  frequency: null,
  collector_type: null,
  place_type: "market",
  date_iso: null,
  receipt_number_visible: null,
  receipt_stated: "no",
  language: "pcm",
  confidence: 0.85,
  unreadable_fields: [],
  notes: "",
  ...over,
});

function readDemand(e: Extract, source: "photo" | "text" = "text"): Demand {
  const check = toCheckInput(e, source);
  if (!check.ok) throw new Error("not a levy document");
  return check.demand;
}

const none = new Set<ScanFieldName>();

describe("buildScanDemand", () => {
  it("keeps source and model confidence when the user changes nothing (T11)", () => {
    const read = readDemand(extract());
    const demand = buildScanDemand({ read, fields: fieldsFromDemand(read), edited: none });
    expect(demand.source).toBe("text");
    expect(demand.confidence).toBe(0.85);
    expect(demand.receipt).toBe("no");
    expect(demand.missing_fields).toEqual(["collector_type"]);
    const verdict = evaluate(demand, REGISTER);
    expect(verdict.status).toBe("AMOUNT_DIFFERS");
    expect(verdict.flags).toContain("no_receipt");
  });

  it("lists every key field that is still empty", () => {
    const read = readDemand(extract({ demand_kind: null, amount_ngn: null }), "photo");
    const demand = buildScanDemand({ read, fields: fieldsFromDemand(read), edited: none });
    expect(demand.missing_fields).toEqual(["demand_kind", "amount_ngn", "collector_type"]);
    expect(evaluate(demand, REGISTER).status).toBe("UNSURE");
  });

  it("keeps a server-listed field the user did not fill, and drops ones they filled", () => {
    const read = readDemand(extract({ unreadable_fields: ["frequency"] }));
    expect(read.missing_fields).toContain("frequency");
    const kept = buildScanDemand({ read, fields: fieldsFromDemand(read), edited: none });
    expect(kept.missing_fields).toEqual(["frequency", "collector_type"]);

    const filled = buildScanDemand({
      read,
      fields: { ...fieldsFromDemand(read), frequency: "per_day" },
      edited: new Set<ScanFieldName>(["frequency"]),
    });
    expect(filled.missing_fields).toEqual(["collector_type"]);
  });

  it("sets confidence to 1 only when the user set every key field", () => {
    const read = readDemand(extract({ confidence: 0.3 }), "photo");
    const fields = { ...fieldsFromDemand(read), collector_type: "lg_official" as const };

    const partly = buildScanDemand({
      read,
      fields,
      edited: new Set<ScanFieldName>(["collector_type"]),
    });
    expect(partly.confidence).toBe(0.3);
    expect(evaluate(partly, REGISTER).status).toBe("UNSURE");

    const all = buildScanDemand({
      read,
      fields,
      edited: new Set<ScanFieldName>(["demand_kind", "amount_ngn", "collector_type"]),
    });
    expect(all.confidence).toBe(1);
    expect(all.missing_fields).toEqual([]);
    expect(all.source).toBe("photo");
    expect(evaluate(all, REGISTER).status).toBe("AMOUNT_DIFFERS");
  });

  it("does not raise confidence when an edited key field was cleared", () => {
    const read = readDemand(extract({ confidence: 0.3, collector_type: "lg_official" }));
    const demand = buildScanDemand({
      read,
      fields: { ...fieldsFromDemand(read), amount_ngn: null },
      edited: new Set<ScanFieldName>(["demand_kind", "amount_ngn", "collector_type"]),
    });
    expect(demand.confidence).toBe(0.3);
    expect(demand.missing_fields).toEqual(["amount_ngn"]);
  });
});

describe("parseExtractAnswer", () => {
  it("reads a not-levy answer as no verdict", () => {
    const e = extract({ is_levy_document: false });
    expect(parseExtractAnswer({ extract: e, check: toCheckInput(e, "photo") })).toEqual({
      kind: "not_levy",
    });
  });

  it("reads a good answer", () => {
    const e = extract();
    const answer = parseExtractAnswer({ extract: e, check: toCheckInput(e, "text") });
    expect(answer?.kind).toBe("ok");
    if (answer?.kind === "ok") {
      expect(answer.demand.amount_ngn).toBe(500);
      expect(answer.demand_name).toBe("Market ticket");
    }
  });

  it("rejects values outside the vocabulary or a broken shape", () => {
    const e = extract();
    const check = toCheckInput(e, "text");
    if (!check.ok) throw new Error("unexpected");
    const bad = { ...check, demand: { ...check.demand, demand_kind: "approved_levy" } };
    expect(parseExtractAnswer({ extract: e, check: bad })).toBeNull();
    expect(parseExtractAnswer({ check: { ...check, demand: { ...check.demand, confidence: 2 } } })).toBeNull();
    expect(parseExtractAnswer({ check: { ...check, demand: { ...check.demand, source: "pick" } } })).toBeNull();
    expect(parseExtractAnswer(null)).toBeNull();
    expect(parseExtractAnswer({ error: "ai_unavailable" })).toBeNull();
  });
});

describe("registerSources", () => {
  it("lists each source once, with its link and date", () => {
    const sources = registerSources(REGISTER);
    const keys = sources.map((s) => `${s.title}|${s.url}|${s.date}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const rule of REGISTER.rules) {
      expect(sources).toContainEqual({
        title: rule.source_title,
        url: rule.source_url,
        date: rule.source_date,
      });
    }
  });
});
