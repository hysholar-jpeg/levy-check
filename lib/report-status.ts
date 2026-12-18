// Browser side: ask the server once per page load whether one-tap report
// sending is set up. Any failure (offline, error, odd answer) counts as "no",
// so the Report screen stays as it was, with copy, WhatsApp and email.
import type { AuthorityId } from "./engine";
import type { ReportRequestBody } from "./report-email";

let pending: Promise<boolean> | null = null;

export function parseReportStatus(body: unknown): boolean {
  return (
    typeof body === "object" &&
    body !== null &&
    (body as { available?: unknown }).available === true
  );
}

export function getReportStatus(fetcher: typeof fetch = fetch): Promise<boolean> {
  if (pending) return pending;
  pending = fetcher("/api/report", { cache: "no-store" })
    .then(async (res) => (res.ok ? parseReportStatus(await res.json()) : false))
    .catch(() => false)
    .then((available) => {
      // Ask again next time if the answer was "no" (it may have been a network blip).
      if (!available) pending = null;
      return available;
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
  | { kind: "sent"; to: "office" | "inbox"; authority_id: AuthorityId | null }
  | { kind: "busy" }
  | { kind: "failed" };

/** What the Report screen shows for an answer from POST /api/report. */
export function parseSendResult(status: number, body: unknown): SendOutcome {
  if (status === 429) return { kind: "busy" };
  if (status !== 200 || typeof body !== "object" || body === null) return { kind: "failed" };
  const { sent, to, authority_id } = body as Record<string, unknown>;
  if (sent !== true || (to !== "office" && to !== "inbox")) return { kind: "failed" };
  const id = AUTHORITY_IDS.find((a) => a === authority_id) ?? null;
  return { kind: "sent", to, authority_id: id };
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
