// Controlled vocabulary and data-file schemas (BRIEF sections 4.2, 6.1, 6.3).
// Pure module: no framework imports, so it runs in the browser and in tests.
import { z } from "zod";

export const DEMAND_KINDS = [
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

export const COLLECTOR_TYPES = [
  "kwirs_official",
  "lg_official",
  "union_association",
  "uniformed_checkpoint",
  "unknown_individual",
  "not_sure",
] as const;

export const PLACE_TYPES = [
  "market",
  "motor_park",
  "road_junction",
  "checkpoint",
  "shop_premises",
  "home",
  "other",
] as const;

export const FREQUENCIES = [
  "per_day",
  "per_week",
  "per_month",
  "per_year",
  "once",
  "unknown",
] as const;

export const RECEIPTS = ["yes", "no", "not_sure"] as const;

export const DemandKind = z.enum(DEMAND_KINDS);
export const CollectorType = z.enum(COLLECTOR_TYPES);
export const PlaceType = z.enum(PLACE_TYPES);
export const Frequency = z.enum(FREQUENCIES);
export const Receipt = z.enum(RECEIPTS);

export type DemandKind = z.infer<typeof DemandKind>;
export type CollectorType = z.infer<typeof CollectorType>;
export type PlaceType = z.infer<typeof PlaceType>;
export type Frequency = z.infer<typeof Frequency>;
export type Receipt = z.infer<typeof Receipt>;

/** ISO date string, e.g. "2026-12-18". */
const IsoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Expected YYYY-MM-DD");

/** One rule in data/register.json (BRIEF 6.1). */
export const RegisterRule = z.object({
  id: z.string().min(1),
  type: z.enum(["levy", "prohibition"]),
  demand_kind: DemandKind,
  name_en: z.string().min(1),
  name_yo: z.string().min(1),
  explain_en: z.string().min(1),
  explain_yo: z.string().min(1),
  /** Empty for prohibitions. */
  allowed_collectors: z.array(CollectorType),
  /** null when the official amount is not known. */
  amount_ngn: z.number().nonnegative().nullable(),
  /** null for prohibitions (no frequency applies). */
  frequency: Frequency.nullable(),
  how_to_pay_en: z.string().nullable(),
  how_to_pay_yo: z.string().nullable(),
  legal_basis: z.string().min(1),
  source_title: z.string().min(1),
  source_url: z.string().url().nullable(),
  source_date: IsoDate.nullable(),
  is_sample: z.boolean(),
  verify: z.boolean(),
});
export type RegisterRule = z.infer<typeof RegisterRule>;

export const Register = z.object({
  version: z.string().min(1),
  last_checked: IsoDate.nullable(),
  rules: z.array(RegisterRule),
});
export type Register = z.infer<typeof Register>;

/**
 * One contact detail. Unknown details are `value: null` with `verify: true`
 * (AGENTS.md hard rule 2). Never invent a value.
 */
export const ContactDetail = z.object({
  value: z.string().min(1).nullable(),
  verify: z.boolean(),
  source: z.string().nullable(),
});
export type ContactDetail = z.infer<typeof ContactDetail>;

/** One office in data/authorities.json (BRIEF 6.3). */
export const Authority = z.object({
  id: z.string().min(1),
  name_en: z.string().min(1),
  name_yo: z.string().min(1),
  handles_en: z.string().min(1),
  handles_yo: z.string().min(1),
  contacts: z.object({
    website: ContactDetail,
    phone: ContactDetail,
    email: ContactDetail,
    address: ContactDetail,
    portal: ContactDetail,
  }),
  note_en: z.string().nullable(),
  note_yo: z.string().nullable(),
});
export type Authority = z.infer<typeof Authority>;

export const Authorities = z.object({
  version: z.string().min(1),
  last_checked: IsoDate.nullable(),
  authorities: z.array(Authority),
});
export type Authorities = z.infer<typeof Authorities>;
