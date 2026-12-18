// Photo and text path (BRIEF 4.1 screen 3): pure helpers for the review step.
// The AI only read the fields; the user corrects them here, and the verdict
// still comes only from evaluate() on the result screen.
// No Zod: this module ships to the browser.
import type { Demand, DemandField, DemandSource } from "./engine";
import type {
  CollectorType,
  DemandKind,
  Frequency,
  PlaceType,
  Receipt,
} from "./engine/schema";
import { COLLECTOR_TYPES, DEMAND_KINDS, FREQUENCIES, PLACE_TYPES, RECEIPTS } from "./engine/vocab";

/** The fields shown as editable chips. */
export interface ScanFields {
  demand_kind: DemandKind | null;
  amount_ngn: number | null;
  frequency: Frequency | null;
  collector_type: CollectorType | null;
  receipt: Receipt | null;
  place_type: PlaceType | null;
}
export type ScanFieldName = keyof ScanFields;

/** Without these three the engine cannot give a firm answer. */
export const KEY_FIELDS = ["demand_kind", "amount_ngn", "collector_type"] as const;

const FIELD_ORDER: readonly DemandField[] = [
  "demand_kind",
  "amount_ngn",
  "frequency",
  "collector_type",
  "receipt",
];

export function fieldsFromDemand(demand: Demand): ScanFields {
  return {
    demand_kind: demand.demand_kind,
    amount_ngn: demand.amount_ngn,
    frequency: demand.frequency,
    collector_type: demand.collector_type,
    receipt: demand.receipt,
    place_type: demand.place_type,
  };
}

/**
 * Build the Demand from the reviewed fields.
 *
 * - source and the model confidence are kept from what the server read.
 * - missing_fields: the key fields that are still empty, plus any field the
 *   server listed that the user did not fill.
 * - A field the user set themselves counts as confirmed. If the user set
 *   every key field, confidence becomes 1 (they chose them, as on the Pick
 *   path). Otherwise the model confidence stays, so a low-confidence read
 *   still reaches UNSURE through engine rule 1.
 */
export function buildScanDemand(input: {
  read: Demand;
  fields: ScanFields;
  edited: ReadonlySet<ScanFieldName>;
}): Demand {
  const { read, fields, edited } = input;
  const serverMissing = new Set(read.missing_fields);
  const keys = new Set<DemandField>(KEY_FIELDS);

  const missing = FIELD_ORDER.filter(
    (f) => fields[f] === null && (keys.has(f) || serverMissing.has(f)),
  );

  const userSetAllKeys = KEY_FIELDS.every((f) => fields[f] !== null && edited.has(f));

  return {
    demand_kind: fields.demand_kind,
    amount_ngn: fields.amount_ngn,
    frequency: fields.frequency,
    collector_type: fields.collector_type,
    place_type: fields.place_type,
    receipt: fields.receipt,
    lga: read.lga,
    source: read.source,
    confidence: userSetAllKeys ? 1 : read.confidence,
    missing_fields: missing,
  };
}

// ---------- reading the /api/extract answer (no Zod in the browser) ----------

export type ExtractAnswer =
  | { kind: "not_levy" }
  | { kind: "ok"; demand: Demand; demand_name: string | null };

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const oneOfOrNull = <T extends string>(list: readonly T[], v: unknown): T | null | undefined =>
  v === null ? null : typeof v === "string" && (list as readonly string[]).includes(v) ? (v as T) : undefined;

const SOURCES: readonly DemandSource[] = ["photo", "text"];

/** Check the 200 answer from /api/extract. Anything unexpected gives null. */
export function parseExtractAnswer(body: unknown): ExtractAnswer | null {
  if (!isObj(body) || !isObj(body.check)) return null;
  const check = body.check;
  if (check.ok === false) return check.reason === "not_levy_document" ? { kind: "not_levy" } : null;
  if (check.ok !== true || !isObj(check.demand)) return null;
  const d = check.demand;

  const demand_kind = oneOfOrNull(DEMAND_KINDS, d.demand_kind);
  const frequency = oneOfOrNull(FREQUENCIES, d.frequency);
  const collector_type = oneOfOrNull(COLLECTOR_TYPES, d.collector_type);
  const place_type = oneOfOrNull(PLACE_TYPES, d.place_type);
  const receipt = oneOfOrNull(RECEIPTS, d.receipt);
  const amountOk =
    d.amount_ngn === null ||
    (typeof d.amount_ngn === "number" && Number.isFinite(d.amount_ngn) && d.amount_ngn >= 0);
  const source = typeof d.source === "string" && SOURCES.includes(d.source as DemandSource)
    ? (d.source as DemandSource)
    : undefined;
  const confidenceOk =
    typeof d.confidence === "number" && d.confidence >= 0 && d.confidence <= 1;
  const missingOk =
    Array.isArray(d.missing_fields) &&
    d.missing_fields.every((f) => FIELD_ORDER.includes(f as DemandField));
  const name = check.demand_name;

  if (
    demand_kind === undefined ||
    frequency === undefined ||
    collector_type === undefined ||
    place_type === undefined ||
    receipt === undefined ||
    !amountOk ||
    source === undefined ||
    !confidenceOk ||
    !missingOk ||
    !(name === null || typeof name === "string")
  ) {
    return null;
  }

  return {
    kind: "ok",
    demand: {
      demand_kind,
      amount_ngn: d.amount_ngn as number | null,
      frequency,
      collector_type,
      place_type,
      receipt,
      lga: null,
      source,
      confidence: d.confidence as number,
      missing_fields: d.missing_fields as DemandField[],
    },
    demand_name: name,
  };
}
