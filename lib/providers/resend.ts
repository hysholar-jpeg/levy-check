// Resend email provider for one-tap reports (POST /api/report). Server side
// only. Calls the Resend HTTP API with fetch; no SDK. It never logs the body,
// the key or the addresses, and its errors carry only a short code.
import "server-only";

export const RESEND_URL = "https://api.resend.com/emails";
export const SEND_TIMEOUT_MS = 10_000;

export type SendErrorCode = "timeout" | "provider_error";

/** A failed send. The message is only the code: never the key, text or addresses. */
export class SendError extends Error {
  readonly code: SendErrorCode;
  constructor(code: SendErrorCode) {
    super(`send_failed: ${code}`);
    this.name = "SendError";
    this.code = code;
  }
}

export interface SendEmailInput {
  apiKey: string;
  /** e.g. "Levy Check <onboarding@resend.dev>" */
  from: string;
  to: string;
  subject: string;
  text: string;
}

/** Send one plain-text email. Resolves with the provider's id on a 2xx answer. */
export async function sendEmail(
  input: SendEmailInput,
  fetchImpl: typeof fetch = fetch,
): Promise<{ id: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), SEND_TIMEOUT_MS);
  try {
    let res: Response;
    try {
      res = await fetchImpl(RESEND_URL, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${input.apiKey}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          from: input.from,
          to: [input.to],
          subject: input.subject,
          text: input.text,
        }),
        signal: controller.signal,
      });
    } catch {
      throw new SendError(controller.signal.aborted ? "timeout" : "provider_error");
    }
    if (!res.ok) throw new SendError("provider_error");
    // The email is accepted on a 2xx answer, even if the reply has no id.
    const data = (await res.json().catch(() => null)) as { id?: unknown } | null;
    return { id: typeof data?.id === "string" ? data.id : "" };
  } finally {
    clearTimeout(timer);
  }
}
