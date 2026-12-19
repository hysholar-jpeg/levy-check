// Brevo email provider for one-tap reports (POST /api/report). Server side
// only. Calls the Brevo transactional email API with fetch; no SDK. It never
// logs the body, the key or the addresses, and its errors carry only a short code.
import "server-only";

export const BREVO_URL = "https://api.brevo.com/v3/smtp/email";
export const SEND_TIMEOUT_MS = 10_000;
/** The sender name shown on every report. */
export const SENDER_NAME = "Levy Check";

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
  /** A plain email address: the sender verified in Brevo. */
  from: string;
  to: string;
  subject: string;
  text: string;
  /** Where replies go. Left out of the request when not given. */
  replyTo?: string | null;
  /** A hidden copy (the Levy Check inbox). Left out of the request when not given. */
  bcc?: string | null;
}

/** Send one plain-text email. Resolves with Brevo's messageId (or "") on any 2xx answer. */
export async function sendEmail(
  input: SendEmailInput,
  fetchImpl: typeof fetch = fetch,
): Promise<{ id: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), SEND_TIMEOUT_MS);
  try {
    let res: Response;
    try {
      res = await fetchImpl(BREVO_URL, {
        method: "POST",
        headers: {
          "api-key": input.apiKey,
          "content-type": "application/json",
          accept: "application/json",
        },
        body: JSON.stringify({
          sender: { name: SENDER_NAME, email: input.from },
          to: [{ email: input.to }],
          subject: input.subject,
          textContent: input.text,
          ...(input.replyTo ? { replyTo: { email: input.replyTo } } : {}),
          ...(input.bcc ? { bcc: [{ email: input.bcc }] } : {}),
        }),
        signal: controller.signal,
      });
    } catch {
      throw new SendError(controller.signal.aborted ? "timeout" : "provider_error");
    }
    if (!res.ok) throw new SendError("provider_error");
    // The email is accepted on a 2xx answer, even if the reply has no messageId.
    const data = (await res.json().catch(() => null)) as { messageId?: unknown } | null;
    return { id: typeof data?.messageId === "string" ? data.messageId : "" };
  } finally {
    clearTimeout(timer);
  }
}
