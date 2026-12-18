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

/** A date that exists in the calendar, given as YYYY, YYYY-MM or YYYY-MM-DD. */
function isRealDate(value: string): boolean {
  const [y, m, d] = value.split("-").map(Number);
  if (m === undefined) return true;
  if (m < 1 || m > 12) return false;
  if (d === undefined) return true;
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

/** Full ISO date, e.g. "2026-12-18". */
const IsoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Expected YYYY-MM-DD")
  .refine(isRealDate, "Not a real date");

/**
 * A source date as precise as the source gives it: "2024", "2026-10" or
 * "2026-10-29". Never pad a year-only date with an invented month or day.
 */
const PartialIsoDate = z
  .string()
  .regex(/^\d{4}(-\d{2}(-\d{2})?)?$/, "Expected YYYY, YYYY-MM or YYYY-MM-DD")
  .refine(isRealDate, "Not a real date");

/** Fields shared by levies and prohibitions (BRIEF 6.1). */
const RuleBase = z.object({
  id: z.string().min(1),
  demand_kind: DemandKind,
  name_en: z.string().min(1),
  name_yo: z.string().min(1),
  explain_en: z.string().min(1),
  explain_yo: z.string().min(1),
  legal_basis: z.string().min(1),
  source_title: z.string().min(1),
  source_url: z.string().url().nullable(),
  source_date: PartialIsoDate.nullable(),
  is_sample: z.boolean(),
  verify: z.boolean(),
});

/** A levy on the approved list. */
export const LevyRule = RuleBase.extend({
  type: z.literal("levy"),
  allowed_collectors: z.array(CollectorType).min(1),
  /** null when the official amount is not known. */
  amount_ngn: z.number().nonnegative().nullable(),
  /** "unknown" when the register does not know the frequency. */
  frequency: Frequency,
  /** Says only what is known (BRIEF 6.2). Never invented payment steps. */
  how_to_pay_en: z.string().min(1),
  how_to_pay_yo: z.string().min(1),
});
export type LevyRule = z.infer<typeof LevyRule>;

/** A banned kind of collection. BRIEF 6.2 "n/a" fields are stored as null / []. */
export const ProhibitionRule = RuleBase.extend({
  type: z.literal("prohibition"),
  allowed_collectors: z.array(CollectorType).length(0),
  amount_ngn: z.null(),
  frequency: z.null(),
  how_to_pay_en: z.null(),
  how_to_pay_yo: z.null(),
});
export type ProhibitionRule = z.infer<typeof ProhibitionRule>;

/** One rule in data/register.json (BRIEF 6.1). */
export const RegisterRule = z.discriminatedUnion("type", [LevyRule, ProhibitionRule]);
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
export const ContactDetail = z
  .object({
    value: z.string().min(1).nullable(),
    verify: z.boolean(),
    source: z.string().min(1).nullable(),
  })
  .refine((c) => c.value !== null || c.verify, {
    message: "An unknown contact detail must have verify: true",
  })
  .refine((c) => c.value === null || c.source !== null, {
    message: "A known contact detail must name its source",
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
