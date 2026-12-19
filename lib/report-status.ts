// Browser side: ask the server once per page load whether one-tap report
// sending is set up. Any failure (offline, error, odd answer, or no answer
// within 5 seconds) counts as "unavailable", so the Report screen stays as it
// was, with copy, WhatsApp and email.
import type { AuthorityId } from "./engine";
import type { ReportRequestBody } from "./report-email";
import { isReportRef } from "./report-ref";

/** "unknown" only until the answer (or the 5 second limit) comes. */
export type ReportStatus = "unknown" | "available" | "unavailable";
export type ReportStatusAnswer = Exclude<ReportStatus, "unknown">;

/** How long the Report screen waits for the answer. */
export const STATUS_TIMEOUT_MS = 5_000;

let pending: Promise<ReportStatusAnswer> | null = null;

export function parseReportStatus(body: unknown): boolean {
  return (
    typeof body === "object" &&
    body !== null &&
    (body as { available?: unknown }).available === true
  );
}

export function getReportStatus(
  fetcher: typeof fetch = fetch,
  timeoutMs: number = STATUS_TIMEOUT_MS,
): Promise<ReportStatusAnswer> {
  if (pending) return pending;
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const giveUp = new Promise<ReportStatusAnswer>((resolve) => {
    timer = setTimeout(() => {
      controller.abort();
      resolve("unavailable");
    }, timeoutMs);
  });
  const ask = fetcher("/api/report", { cache: "no-store", signal: controller.signal })
    .then(async (res): Promise<ReportStatusAnswer> =>
      res.ok && parseReportStatus(await res.json()) ? "available" : "unavailable",
    )
    .catch((): ReportStatusAnswer => "unavailable");
  pending = Promise.race([ask, giveUp]).then((status) => {
    clearTimeout(timer);
    // Ask again next time if the answer was "no" (it may have been a network blip).
    if (status !== "available") pending = null;
    return status;
  });
  return pending;
}

/** For tests only. */
export function resetReportStatusForTests(): void {
  pending = null;
}

// ---------- sending ----------

const AUTHORITY_IDS: readonly AuthorityId[] = ["A-KWIRS", "A-OMBUD", "A-LG", "A-PCC", "A-POLICE"];

/** Longer than the server's 10 second provider timeout. */
export const SEND_REQUEST_TIMEOUT_MS = 25_000;

export type SendOutcome =
  | {
      kind: "sent";
      to: "office" | "inbox";
      authority_id: AuthorityId | null;
      /** LC-YYMMDD-XXXX, or null when the answer has none in that format. */
      ref: string | null;
    }
  | { kind: "busy" }
  | { kind: "busy_all" }
  | { kind: "failed" };

/** What the Report screen shows for an answer from POST /api/report. */
export function parseSendResult(status: number, body: unknown): SendOutcome {
  if (status === 429) {
    const scope = typeof body === "object" && body !== null ? (body as { scope?: unknown }).scope : undefined;
    return scope === "all" ? { kind: "busy_all" } : { kind: "busy" };
  }
  if (status !== 200 || typeof body !== "object" || body === null) return { kind: "failed" };
  const { sent, to, authority_id, ref } = body as Record<string, unknown>;
  if (sent !== true || (to !== "office" && to !== "inbox")) return { kind: "failed" };
  const id = AUTHORITY_IDS.find((a) => a === authority_id) ?? null;
  // A missing or odd reference does not undo the send: it is just not shown.
  return { kind: "sent", to, authority_id: id, ref: isReportRef(ref) ? ref : null };
}

/** POST the report. Offline, a timeout or any error gives { kind: "failed" }. */
export async function sendReport(
  body: ReportRequestBody,
  fetcher: typeof fetch = fetch,
  timeoutMs: number = SEND_REQUEST_TIMEOUT_MS,
): Promise<SendOutcome> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetcher("/api/report", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    const json: unknown = await res.json().catch(() => null);
    return parseSendResult(res.status, json);
  } catch {
    return { kind: "failed" };
  } finally {
    clearTimeout(timer);
  }
}
