// The verdict engine (BRIEF section 5). Pure, deterministic, no framework
// imports: it runs in the browser (offline Pick path) and in tests.
// AI never decides a verdict; it can only fill a Demand, which is validated
// and then judged here.
import type {
  CollectorType,
  DemandKind,
  Frequency,
  LevyRule,
  PlaceType,
  Receipt,
  Register,
  RegisterRule,
} from "./schema";

export type Status =
  | "APPROVED"
  | "APPROVED_RATE_UNKNOWN"
  | "AMOUNT_DIFFERS"
  | "PROHIBITED"
  | "NOT_ON_LIST"
  | "UNSURE";

export type DemandSource = "pick" | "photo" | "text";

/** Fields a demand can be missing; they map to follow-up questions. */
export type DemandField =
  | "demand_kind"
  | "amount_ngn"
  | "frequency"
  | "collector_type"
  | "receipt";

export interface Demand {
  demand_kind: DemandKind | null;
  amount_ngn: number | null;
  frequency: Frequency | null;
  collector_type: CollectorType | null;
  place_type: PlaceType | null;
  receipt: Receipt | null;
  lga: string | null;
  source: DemandSource;
  /** 0 to 1. Always 1 on the Pick path. */
  confidence: number;
  missing_fields: DemandField[];
}

export type FlagCode = "no_receipt" | "collector_not_authorised" | "collector_unclear";

export type Note =
  | { code: "frequency_differs"; register_frequency: Frequency; demand_frequency: Frequency }
  | { code: "ask_rate"; amount_ngn: number; frequency: Frequency };

export type QuestionCode =
  | "what_for"
  | "amount"
  | "how_often"
  | "who_asked"
  | "receipt"
  | "retake_photo";

export type NextStep = "stay_calm" | "ask_receipt" | "report_after";

export type AuthorityId = "A-KWIRS" | "A-OMBUD" | "A-LG" | "A-PCC" | "A-POLICE";

export type RouteCondition =
  | "if_no_fix"
  | "if_threats"
  | "for_information"
  | "if_named_on_ticket"
  | "maladministration";

export interface Route {
  id: AuthorityId;
  condition: RouteCondition | null;
}

export interface Citation {
  rule_id: string;
  title: string;
  url: string | null;
  date: string | null;
}

export interface Verdict {
  status: Status;
  /** The matched register rule, copied from the register. null for NOT_ON_LIST and UNSURE. */
  rule: RegisterRule | null;
  citations: Citation[];
  register_version: string;
  register_last_checked: string | null;
  /** True when the matched rule's amount is a SAMPLE placeholder. */
  is_sample: boolean;
  flags: FlagCode[];
  notes: Note[];
  next_steps: NextStep[];
  /** Offices to report to, in the order to try. Empty when there is nothing to report. */
  authorities: Route[];
  unsure_questions: QuestionCode[];
}

export const CONFIDENCE_THRESHOLD = 0.5;
const NEXT_STEPS: NextStep[] = ["stay_calm", "ask_receipt", "report_after"];
const OFFICIALS: CollectorType[] = ["kwirs_official", "lg_official"];

const QUESTION_FOR_FIELD: Record<DemandField, QuestionCode> = {
  demand_kind: "what_for",
  amount_ngn: "amount",
  frequency: "how_often",
  collector_type: "who_asked",
  receipt: "receipt",
};
const FIELD_ORDER: DemandField[] = [
  "demand_kind",
  "amount_ngn",
  "frequency",
  "collector_type",
  "receipt",
];

export function evaluate(demand: Demand, register: Register): Verdict {
  const base = {
    register_version: register.version,
    register_last_checked: register.last_checked,
    next_steps: NEXT_STEPS,
  };

  // Rule 1: low confidence or no demand kind.
  const lowConfidence =
    demand.source !== "pick" && demand.confidence < CONFIDENCE_THRESHOLD;
  if (lowConfidence || demand.demand_kind === null) {
    return {
      ...base,
      status: "UNSURE",
      rule: null,
      citations: [],
      is_sample: false,
      flags: receiptFlag(demand),
      notes: [],
      authorities: [],
      unsure_questions: unsureQuestions(demand),
    };
  }

  const kind = demand.demand_kind;

  // Rule 2: a prohibition matches.
  const prohibition = register.rules.find(
    (r) => r.type === "prohibition" && r.demand_kind === kind,
  );
  if (prohibition) {
    return {
      ...base,
      status: "PROHIBITED",
      rule: prohibition,
      citations: [cite(prohibition)],
      is_sample: prohibition.is_sample,
      flags: receiptFlag(demand),
      notes: [],
      authorities: route("PROHIBITED", kind, demand),
      unsure_questions: [],
    };
  }

  // Rule 3: levy match.
  const levy = register.rules.find(
    (r): r is LevyRule => r.type === "levy" && r.demand_kind === kind,
  );
  if (!levy) {
    return {
      ...base,
      status: "NOT_ON_LIST",
      rule: null,
      citations: levySources(register),
      is_sample: false,
      flags: receiptFlag(demand),
      notes: [],
      authorities: route("NOT_ON_LIST", kind, demand),
      unsure_questions: [],
    };
  }

  const { status, notes } = compareAmount(levy, demand);
  return {
    ...base,
    status,
    rule: levy,
    citations: [cite(levy)],
    is_sample: levy.is_sample,
    flags: [...receiptFlag(demand), ...collectorFlags(levy, demand)],
    notes,
    authorities: route(status, kind, demand),
    unsure_questions: [],
  };
}

function compareAmount(
  levy: LevyRule,
  demand: Demand,
): { status: Status; notes: Note[] } {
  if (levy.amount_ngn === null) return { status: "APPROVED_RATE_UNKNOWN", notes: [] };
  if (demand.amount_ngn === null) {
    return {
      status: "APPROVED",
      notes: [{ code: "ask_rate", amount_ngn: levy.amount_ngn, frequency: levy.frequency }],
    };
  }
  if (
    isKnown(levy.frequency) &&
    isKnown(demand.frequency) &&
    levy.frequency !== demand.frequency
  ) {
    return {
      status: "AMOUNT_DIFFERS",
      notes: [
        {
          code: "frequency_differs",
          register_frequency: levy.frequency,
          demand_frequency: demand.frequency,
        },
      ],
    };
  }
  return {
    status: demand.amount_ngn === levy.amount_ngn ? "APPROVED" : "AMOUNT_DIFFERS",
    notes: [],
  };
}

function isKnown(f: Frequency | null): f is Exclude<Frequency, "unknown"> {
  return f !== null && f !== "unknown";
}

function receiptFlag(demand: Demand): FlagCode[] {
  return demand.receipt === "no" ? ["no_receipt"] : [];
}

function collectorFlags(levy: LevyRule, demand: Demand): FlagCode[] {
  const flags: FlagCode[] = [];
  const c = demand.collector_type;
  // "not sure" or missing is unclear, not unauthorised.
  if (c !== null && c !== "not_sure" && !levy.allowed_collectors.includes(c)) {
    flags.push("collector_not_authorised");
  }
  if (levy.demand_kind === "property_rate" && (c === null || !OFFICIALS.includes(c))) {
    flags.push("collector_unclear");
  }
  return flags;
}

function unsureQuestions(demand: Demand): QuestionCode[] {
  const missing = new Set<DemandField>(demand.missing_fields);
  // Nothing specific listed: ask the two questions that matter most.
  if (missing.size === 0) {
    missing.add("demand_kind");
    missing.add("amount_ngn");
  }
  if (demand.demand_kind === null) missing.add("demand_kind");
  const questions = FIELD_ORDER.filter((f) => missing.has(f)).map(
    (f) => QUESTION_FOR_FIELD[f],
  );
  if (demand.source === "photo") questions.push("retake_photo");
  return questions;
}

function cite(rule: RegisterRule): Citation {
  return {
    rule_id: rule.id,
    title: rule.source_title,
    url: rule.source_url,
    date: rule.source_date,
  };
}

/** For NOT_ON_LIST: the sources of the levy list we checked against. */
function levySources(register: Register): Citation[] {
  const seen = new Set<string>();
  const out: Citation[] = [];
  for (const r of register.rules) {
    if (r.type !== "levy" || seen.has(r.source_title)) continue;
    seen.add(r.source_title);
    out.push(cite(r));
  }
  return out;
}

/** Where to report, in order (BRIEF 5.4). */
export function route(status: Status, kind: DemandKind, demand: Demand): Route[] {
  const r = (id: AuthorityId, condition: RouteCondition | null = null): Route => ({
    id,
    condition,
  });
  let routes: Route[];

  if (status === "PROHIBITED") {
    routes =
      kind === "association_pit"
        ? [r("A-KWIRS"), r("A-OMBUD")]
        : [r("A-OMBUD"), r("A-POLICE", "if_threats"), r("A-KWIRS", "for_information")];
  } else if (status === "AMOUNT_DIFFERS" || status === "NOT_ON_LIST") {
    switch (demand.collector_type) {
      case "kwirs_official":
        routes = [r("A-KWIRS"), r("A-OMBUD", "if_no_fix")];
        break;
      case "lg_official":
        routes = [r("A-LG"), r("A-OMBUD", "if_no_fix")];
        break;
      case "union_association":
      case "uniformed_checkpoint":
      case "unknown_individual":
        routes = [r("A-OMBUD"), r("A-POLICE", "if_threats"), r("A-KWIRS", "for_information")];
        break;
      default:
        routes = [
          r("A-KWIRS", "if_named_on_ticket"),
          r("A-LG", "if_named_on_ticket"),
          r("A-OMBUD"),
        ];
    }
  } else {
    return [];
  }

  // Maladministration angle: an official refused a receipt.
  const official = demand.collector_type !== null && OFFICIALS.includes(demand.collector_type);
  if (demand.receipt === "no" && official) routes.push(r("A-PCC", "maladministration"));
  return routes;
}
