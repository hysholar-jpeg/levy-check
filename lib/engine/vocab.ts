// Controlled vocabulary (BRIEF 4.2) as plain arrays, with no Zod, so client
// pages can use it without shipping Zod. schema.ts re-exports these.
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
