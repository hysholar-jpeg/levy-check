// /api/report: one-tap sending of a report by email. Kept out of the route
// file so tests can pass a fake sender, env, limiters and data.
//
// The server trusts nothing but the demand itself: it re-runs the engine,
// picks the office from the verdict, builds the email with the same code as
// the browser preview (lib/report-email.ts) and chooses the recipient from
// its own settings. It never logs the demand, the text, the IP or addresses.
import "server-only";
import { z } from "zod";
import { isDemand } from "../check-session";
import { evaluate, type AuthorityId, type Demand } from "../engine";
import type { Authority, Register } from "../engine/schema";
import { REGISTER, getAuthority } from "../engine/data";
import { sendEmail, type SendEmailInput } from "../providers/brevo";
import {
  buildReportEmail,
  canSendDirect,
  chooseRecipient,
  isReportable,
  looksLikeEmail,
  reportOfficeId,
} from "../report-email";
import { makeReportRef } from "../report-ref";
import {
  clientKey,
  createRateLimiter,
  jsonError,
  readJsonBody,
  type RateLimiter,
} from "./rate-limit";

const MAX_BODY_BYTES = 4 * 1024;

/** 3 sends per 10 minutes per client IP. */
export const reportLimiter = createRateLimiter(3, 10 * 60_000);
/**
 * For all clients together (in memory, per server instance): 20 sends per
 * hour and 100 per 24 hours. Keeps the email account under its sending limit
 * even if many phones or a script send at once.
 */
export const reportHourLimiter = createRateLimiter(20, 60 * 60_000);
export const reportDayLimiter = createRateLimiter(100, 24 * 60 * 60_000);
const ALL_CLIENTS = "all";

const AUTHORITY_IDS = [
  "A-KWIRS",
  "A-OMBUD",
  "A-LG",
  "A-PCC",
  "A-POLICE",
] as const satisfies readonly AuthorityId[];

/** A YYYY-MM-DD date that exists in the calendar. */
function isRealDay(value: string): boolean {
  const [y, m, d] = value.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return (
    date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d
  );
}

// Unknown keys (a verdict, text, recipient or a typed demand_name from the
// client) are dropped, not an error: no free text ever reaches the email.
const Body = z.object({
  demand: z.unknown().refine(isDemand),
  date_iso: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(isRealDay),
  office_id: z.enum(AUTHORITY_IDS).optional(),
});

/** A fresh demand with only the known fields. */
function copyDemand(d: Demand): Demand {
  return {
    demand_kind: d.demand_kind,
    amount_ngn: d.amount_ngn,
    frequency: d.frequency,
    collector_type: d.collector_type,
    place_type: d.place_type,
    receipt: d.receipt,
    lga: d.lga,
    source: d.source,
    confidence: d.confidence,
    missing_fields: [...d.missing_fields],
  };
}

type Env = Record<string, string | undefined>;

/**
 * Provider, key, sender and inbox, or null when sending is not set up. All
 * four are needed: REPORT_EMAIL_PROVIDER "brevo" (any letter case), a key,
 * REPORT_EMAIL_FROM as a plain email address (the sender verified in Brevo)
 * and REPORT_EMAIL_TO as the Levy Check inbox.
 */
function sendConfig(env: Env): { apiKey: string; from: string; inbox: string } | null {
  const provider = env.REPORT_EMAIL_PROVIDER?.trim().toLowerCase();
  const apiKey = env.REPORT_EMAIL_API_KEY?.trim();
  const from = env.REPORT_EMAIL_FROM?.trim();
  const inbox = env.REPORT_EMAIL_TO?.trim();
  if (provider !== "brevo" || !apiKey || !looksLikeEmail(from) || !looksLikeEmail(inbox)) {
    return null;
  }
  return { apiKey, from, inbox };
}

/** True when sending is set up. Says only true or false: never a setting. */
export function isReportSendingAvailable(env: Env = process.env): boolean {
  return sendConfig(env) !== null;
}

export type Sender = (input: SendEmailInput) => Promise<{ id: string }>;

export interface ReportDeps {
  env?: Env;
  sender?: Sender;
  /** Per client IP. */
  limiter?: RateLimiter;
  /** For all clients together. */
  hourLimiter?: RateLimiter;
  dayLimiter?: RateLimiter;
  /** The register and offices. Tests only: the app always uses data/*.json. */
  data?: { register: Register; getAuthority: (id: AuthorityId) => Authority };
  /** Makes the reference number from the send time. Tests only. */
  makeRef?: (now: Date) => string;
}

const noStore = { "cache-control": "no-store" };

export async function handleReport(request: Request, deps: ReportDeps = {}) {
  const env = deps.env ?? process.env;
  const sender = deps.sender ?? ((input: SendEmailInput) => sendEmail(input));
  const limits: [RateLimiter, string][] = [
    [deps.limiter ?? reportLimiter, clientKey(request)],
    [deps.hourLimiter ?? reportHourLimiter, ALL_CLIENTS],
    [deps.dayLimiter ?? reportDayLimiter, ALL_CLIENTS],
  ];
  const register = deps.data?.register ?? REGISTER;
  const authorityById = deps.data?.getAuthority ?? getAuthority;

  const raw = await readJsonBody(request, MAX_BODY_BYTES);
  if (!raw.ok) return raw.error === "too_large" ? jsonError(413, "too_large") : jsonError(400, "bad_request");
  const parsed = Body.safeParse(raw.value);
  if (!parsed.success) return jsonError(400, "bad_request");

  // The verdict comes from the engine here, never from the client.
  const demand = copyDemand(parsed.data.demand as Demand);
  const verdict = evaluate(demand, register);
  if (!isReportable(verdict.status) || verdict.authorities.length === 0) {
    return jsonError(400, "not_reportable");
  }

  // The office the report is addressed to: the same rule as the preview (an
  // office with no condition on the route and a confirmed email, if any).
  const authorityId: AuthorityId = reportOfficeId(
    verdict.authorities,
    authorityById,
    parsed.data.office_id,
  );
  const authority = authorityById(authorityId);

  const config = sendConfig(env);
  const recipient = config ? chooseRecipient({
        authority,
        env,
        direct: canSendDirect(verdict.authorities, authorityId, authorityById),
      }) : null;
  if (!config || !recipient) return jsonError(503, "not_configured");

  // Every limit is checked before the provider is called. A refused request
  // counts against none of them.
  const now = Date.now();
  const refused = limits.find(([limiter, key]) => !limiter.allows(key, now));
  if (refused) {
    // Say whether this phone or every phone together hit the limit, so the
    // screen does not blame a phone that sent nothing.
    return jsonError(429, "busy", { scope: refused[1] === ALL_CLIENTS ? "all" : "phone" });
  }
  for (const [limiter, key] of limits) limiter.take(key, now);

  // A reference number the person can quote when they follow up. It is in
  // the subject, the last line of the body and the answer to the browser.
  const ref = (deps.makeRef ?? makeReportRef)(new Date(now));
  const email = buildReportEmail({
    verdict,
    session: { demand, date_iso: parsed.data.date_iso },
    authority,
    ref,
  });

  try {
    await sender({
      apiKey: config.apiKey,
      from: config.from,
      to: recipient.email,
      subject: email.subject,
      text: email.text,
      // An office can reply to the Levy Check reports desk, and the desk gets
      // a hidden copy of every report sent to an office. The desk itself gets
      // no reply-to and no copy.
      ...(recipient.kind === "office" ? { replyTo: config.inbox, bcc: config.inbox } : {}),
    });
  } catch {
    return jsonError(502, "send_failed");
  }

  return Response.json(
    { sent: true, to: recipient.kind, authority_id: authorityId, ref },
    { headers: noStore },
  );
}
