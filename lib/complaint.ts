// Deterministic complaint drafts (BRIEF 7, A2 template fallback). Works with
// AI off. Uses only the facts passed in, the register rule and source from the
// verdict, and the office name from data/authorities.json. It never adds names
// of people, phone numbers, emails or links. Pure module: safe in the browser.
import type { AuthorityId, Demand, Status, Verdict } from "./engine";
import { getAuthority } from "./engine/data";
import type { Authority, CollectorType, Frequency, PlaceType, Receipt } from "./engine/schema";
import { translate, type Language, type MessageKey } from "./i18n";
import { countWords, stripContacts } from "./text";

export const NAME_PLACEHOLDER = "[your name]";
export const PHONE_PLACEHOLDER = "[your phone number]";
export const MAX_DRAFT_WORDS = 180;

/** Trades from the Pick flow (BRIEF 4.2). "other" or unknown codes are left out of the draft. */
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

/** Kwara's 16 Local Government Areas (BRIEF 4.2). Any other LGA text is left out. */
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

/**
 * The session fields a draft needs. A local type so this module does not
 * depend on the UI's check-session module; the integrator aligns the two.
 */
export interface ComplaintSession {
  trade: string | null;
  demand_name: string | null;
  /** The date of the demand, YYYY-MM-DD. Anything else is left out. */
  date_iso: string;
  demand: Demand;
}

/** The parts of a verdict a draft uses (a full Verdict fits). */
export interface ComplaintVerdict {
  status: Status;
  rule: { id: string; name_en: string; name_yo: string; source_title: string } | null;
  citations: Pick<Verdict["citations"][number], "title">[];
  register_version: string;
}

export interface ComplaintInput {
  verdict: ComplaintVerdict;
  session: ComplaintSession;
  /** The office the draft is addressed to. */
  authority: Pick<Authority, "id" | "name_en" | "name_yo">;
  lang: Language;
}

export interface EscalationInput extends ComplaintInput {
  /** The date of the first complaint (YYYY-MM-DD or a full ISO time). */
  first_complaint_date: string;
}

export interface Draft {
  subject: string;
  body: string;
}

const TRADE_KEY: Record<Exclude<Trade, "other">, MessageKey> = {
  market_trader: "complaint.trade.market_trader",
  shop_owner: "complaint.trade.shop_owner",
  rider: "complaint.trade.rider",
  bus_taxi: "complaint.trade.bus_taxi",
  butcher: "complaint.trade.butcher",
  landlord: "complaint.trade.landlord",
};
const FREQ_KEY: Record<Exclude<Frequency, "unknown">, MessageKey> = {
  per_day: "complaint.freq.per_day",
  per_week: "complaint.freq.per_week",
  per_month: "complaint.freq.per_month",
  per_year: "complaint.freq.per_year",
  once: "complaint.freq.once",
};
const PLACE_KEY: Record<Exclude<PlaceType, "other">, MessageKey> = {
  market: "complaint.place.market",
  motor_park: "complaint.place.motor_park",
  road_junction: "complaint.place.road_junction",
  checkpoint: "complaint.place.checkpoint",
  shop_premises: "complaint.place.shop_premises",
  home: "complaint.place.home",
};
const COLLECTOR_KEY: Record<Exclude<CollectorType, "not_sure">, MessageKey> = {
  kwirs_official: "complaint.collector.kwirs_official",
  lg_official: "complaint.collector.lg_official",
  union_association: "complaint.collector.union_association",
  uniformed_checkpoint: "complaint.collector.uniformed_checkpoint",
  unknown_individual: "complaint.collector.unknown_individual",
};
const RECEIPT_KEY: Record<Receipt, MessageKey> = {
  yes: "complaint.receipt.yes",
  no: "complaint.receipt.no",
  not_sure: "complaint.receipt.not_sure",
};
const FINDING_KEY: Record<Status, MessageKey> = {
  PROHIBITED: "complaint.finding.prohibited",
  AMOUNT_DIFFERS: "complaint.finding.amount_differs",
  APPROVED: "complaint.finding.approved",
  APPROVED_RATE_UNKNOWN: "complaint.finding.approved",
  NOT_ON_LIST: "complaint.finding.not_on_list",
  UNSURE: "complaint.finding.unsure",
};

function has<K extends string>(map: Record<K, MessageKey>, key: string | null): key is K {
  return key !== null && Object.hasOwn(map, key);
}

/** YYYY-MM-DD from a date or ISO time, or null if it is not a date. */
export function isoDay(value: string | null | undefined): string | null {
  const m = value?.match(/^(\d{4}-\d{2}-\d{2})(?:$|T)/);
  return m ? m[1] : null;
}

/** "2000" -> "2,000". Whole naira only in a draft. */
function formatNaira(amount: number): string {
  return Math.round(amount)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

function capitalise(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Facts in the draft's language. A fact is null when it is not known. */
export interface ComplaintFacts {
  authority: string;
  trade: string | null;
  demand: string;
  amount: string | null;
  frequency: string | null;
  place: string | null;
  /** The kind of place without the LGA, for the subject line. */
  place_label: string | null;
  date: string | null;
  collector: string | null;
  receipt: string | null;
  finding: string;
  rule_name: string | null;
  /** Register rule id, e.g. B-STICK, so the office can look it up. */
  rule_id: string | null;
  source: string | null;
  register_version: string;
}

/** Collect the known facts for a draft, in the draft's language. */
export function complaintFacts({ verdict, session, authority, lang }: ComplaintInput): ComplaintFacts {
  const t = (key: MessageKey, vars?: Record<string, string>) => translate(lang, key, vars);
  const d = session.demand;
  const ruleName = verdict.rule ? (lang === "yo" ? verdict.rule.name_yo : verdict.rule.name_en) : null;

  const written = session.demand_name ? stripContacts(session.demand_name).slice(0, 80) : "";
  const demand = written || ruleName || t("complaint.generic_demand");

  const placeLabel = has(PLACE_KEY, d.place_type) ? t(PLACE_KEY[d.place_type]) : null;
  const lga = KWARA_LGAS.find((name) => name === d.lga?.trim()) ?? null;
  let place: string | null = null;
  if (placeLabel && lga) place = t("complaint.place_in_lga", { place: placeLabel, lga });
  else if (placeLabel) place = placeLabel;
  else if (lga) place = t("complaint.lga_only", { lga });

  const titles = [...new Set(verdict.citations.map((c) => c.title).filter(Boolean))];
  const source = verdict.rule?.source_title ?? (titles.length > 0 ? titles.join("; ") : null);

  return {
    authority: lang === "yo" ? authority.name_yo : authority.name_en,
    trade: has(TRADE_KEY, session.trade) ? t(TRADE_KEY[session.trade]) : null,
    demand,
    amount: d.amount_ngn !== null && d.amount_ngn >= 0 ? formatNaira(d.amount_ngn) : null,
    frequency: has(FREQ_KEY, d.frequency) ? t(FREQ_KEY[d.frequency]) : null,
    place,
    place_label: placeLabel,
    date: isoDay(session.date_iso),
    collector: has(COLLECTOR_KEY, d.collector_type) ? t(COLLECTOR_KEY[d.collector_type]) : null,
    receipt: d.receipt !== null ? t(RECEIPT_KEY[d.receipt]) : null,
    finding: verdict.status,
    rule_name: ruleName,
    rule_id: verdict.rule?.id ?? null,
    source,
    register_version: verdict.register_version,
  };
}

/** The "Details:" list, the finding and its source. Unknown facts are left out. */
function factsBlock(f: ComplaintFacts, lang: Language): string[] {
  const t = (key: MessageKey, vars?: Record<string, string>) => translate(lang, key, vars);
  const lines = [t("complaint.details"), `- ${t("complaint.fact_what", { demand: f.demand })}`];
  if (f.amount !== null) {
    lines.push(
      `- ${
        f.frequency
          ? t("complaint.fact_amount_freq", { amount: f.amount, frequency: f.frequency })
          : t("complaint.fact_amount", { amount: f.amount })
      }`,
    );
  }
  if (f.place) lines.push(`- ${t("complaint.fact_place", { place: f.place })}`);
  if (f.date) lines.push(`- ${t("complaint.fact_date", { date: f.date })}`);
  if (f.collector) lines.push(`- ${t("complaint.fact_collector", { collector: f.collector })}`);
  if (f.receipt) lines.push(`- ${f.receipt}`);
  return lines;
}

function findingSentence(f: ComplaintFacts, lang: Language, withSource = true): string {
  const status = f.finding as Status;
  const finding = translate(lang, FINDING_KEY[status], {
    version: f.register_version,
    rule: f.rule_name ?? f.demand,
  });
  if (status === "UNSURE") return finding;
  const parts = [finding];
  if (f.rule_id) parts.push(`${translate(lang, "result.rule_id", { id: f.rule_id })}.`);
  if (f.source && (withSource || !f.rule_id)) parts.push(translate(lang, "complaint.source", { source: f.source }));
  return parts.join(" ");
}

function closing(input: ComplaintInput, lang: Language): string[] {
  const lines: string[] = [];
  if (input.session.demand.source === "photo") lines.push(translate(lang, "complaint.photo"), "");
  lines.push(translate(lang, "complaint.thanks"), NAME_PLACEHOLDER, PHONE_PLACEHOLDER);
  return lines;
}

interface Layout {
  /** Add the place and date to the subject line. */
  subjectTail: boolean;
  greeting: boolean;
  /** Quote the source title. Dropped last; the rule id still lets the office look it up. */
  source: boolean;
}
const LAYOUTS: Layout[] = [
  { subjectTail: true, greeting: true, source: true },
  { subjectTail: false, greeting: true, source: true },
  { subjectTail: false, greeting: false, source: true },
  { subjectTail: false, greeting: false, source: false },
];

/** Subject and body together stay under MAX_DRAFT_WORDS: drop extras until they fit. */
function fit(build: (layout: Layout) => Draft): Draft {
  let draft: Draft | null = null;
  for (const layout of LAYOUTS) {
    draft = build(layout);
    if (countWords(`${draft.subject}\n${draft.body}`) < MAX_DRAFT_WORDS) return draft;
  }
  return draft!;
}

function subjectTail(f: ComplaintFacts): string {
  return [f.place_label, f.date].filter(Boolean).map((part) => `, ${part}`).join("");
}

/** First complaint to the office in `authority` (BRIEF 7 template skeleton). */
export function buildComplaint(input: ComplaintInput): Draft {
  const { lang } = input;
  const t = (key: MessageKey, vars?: Record<string, string>) => translate(lang, key, vars);
  const f = complaintFacts(input);

  const intro = f.trade
    ? `${capitalise(t("complaint.i_am", { trade: f.trade }))} ${t("complaint.intro")}`
    : t("complaint.intro");

  return fit((layout) => ({
    subject: t("complaint.subject", { demand: f.demand }) + (layout.subjectTail ? subjectTail(f) : ""),
    body: [
      t("complaint.to", { authority: f.authority }),
      "",
      ...(layout.greeting ? [t("complaint.greeting"), ""] : []),
      intro,
      "",
      ...factsBlock(f, lang),
      "",
      findingSentence(f, lang, layout.source),
      "",
      t("complaint.requests"),
      "",
      ...closing(input, lang),
    ].join("\n"),
  }));
}

/**
 * Follow-up addressed to the Office of the Tax Ombud. `authority` is the
 * office the first complaint went to; the draft names the first date.
 */
export function buildEscalation(input: EscalationInput): Draft {
  const { lang } = input;
  const t = (key: MessageKey, vars?: Record<string, string>) => translate(lang, key, vars);
  const ombudId: AuthorityId = "A-OMBUD";
  const ombud = getAuthority(ombudId);
  const f = complaintFacts({ ...input, authority: ombud });
  const firstOffice = lang === "yo" ? input.authority.name_yo : input.authority.name_en;
  const firstDate = isoDay(input.first_complaint_date);

  const intro: string[] = [];
  if (f.trade) intro.push(capitalise(t("complaint.i_am", { trade: f.trade })));
  if (firstDate) {
    intro.push(
      input.authority.id === ombudId
        ? t("complaint.escalation.first_same", { date: firstDate })
        : t("complaint.escalation.first", { date: firstDate, authority: firstOffice }),
    );
  }

  return fit((layout) => ({
    subject: t("complaint.escalation.subject", { demand: f.demand }),
    body: [
      t("complaint.to", { authority: f.authority }),
      "",
      ...(layout.greeting ? [t("complaint.greeting"), ""] : []),
      ...(intro.length > 0 ? [intro.join(" "), ""] : []),
      ...factsBlock(f, lang),
      "",
      findingSentence(f, lang, layout.source),
      "",
      t("complaint.escalation.requests"),
      "",
      ...closing(input, lang),
    ].join("\n"),
  }));
}
