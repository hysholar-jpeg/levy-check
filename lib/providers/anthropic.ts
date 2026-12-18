// Anthropic (Claude) provider for lib/ai.ts. Server side only.
// Calls the Messages API with fetch; no SDK, to keep the server bundle small.
// It never logs the prompt, the image or the key.
import "server-only";
import type { Provider, ProviderRequest } from "../ai";

export const ANTHROPIC_URL = "https://api.anthropic.com/v1/messages";
export const ANTHROPIC_VERSION = "2026-10-21";

/** A JSON answer for A1 or A2 is short; this leaves room for brief thinking. */
const MAX_TOKENS = 4096;

/** Models that take `output_config.effort` (Claude 5 family and later). */
const EFFORT_MODELS = /^claude-(opus|sonnet|haiku|fable|mythos)-5/;

/** Models that take server-side refusal fallbacks (`fallbacks: "default"`). */
const FALLBACK_MODELS = new Set([
  "claude-opus-5-5",
  "claude-opus-5",
  "claude-sonnet-5-5",
  "claude-fable-5-2",
  "claude-fable-5-1",
]);
const FALLBACK_BETA = "server-side-fallback-2026-07-01";

export function buildAnthropicRequest(req: ProviderRequest): {
  url: string;
  init: RequestInit;
} {
  const content: unknown[] = [];
  if (req.image) {
    content.push({
      type: "image",
      source: { type: "base64", media_type: req.image.mimeType, data: req.image.base64 },
    });
  }
  content.push({ type: "text", text: req.user });

  const body: Record<string, unknown> = {
    model: req.model,
    max_tokens: MAX_TOKENS,
    system: req.system,
    messages: [{ role: "user", content }],
  };
  const headers: Record<string, string> = {
    "content-type": "application/json",
    "x-api-key": req.apiKey,
    "anthropic-version": ANTHROPIC_VERSION,
  };
  // Reading a ticket or drafting a short letter does not need deep thinking:
  // low effort keeps the answer inside the 20 second timeout.
  if (EFFORT_MODELS.test(req.model)) body.output_config = { effort: "low" };
  if (FALLBACK_MODELS.has(req.model)) {
    body.fallbacks = "default";
    headers["anthropic-beta"] = FALLBACK_BETA;
  }

  return {
    url: ANTHROPIC_URL,
    init: { method: "POST", headers, body: JSON.stringify(body), signal: req.signal },
  };
}

interface MessagesResponse {
  stop_reason?: string | null;
  content?: { type?: string; text?: unknown }[];
}

/** Returns the model's text. Errors carry only a short code, never the body or key. */
export async function anthropicProvider(
  req: ProviderRequest,
  fetchImpl: typeof fetch = fetch,
): Promise<string> {
  const { url, init } = buildAnthropicRequest(req);
  const res = await fetchImpl(url, init);
  if (!res.ok) throw new Error(`anthropic_http_${res.status}`);
  const data = (await res.json()) as MessagesResponse;
  if (data.stop_reason === "refusal") throw new Error("anthropic_refusal");
  return (data.content ?? [])
    .filter((b) => b.type === "text" && typeof b.text === "string")
    .map((b) => b.text as string)
    .join("");
}

// Type check: anthropicProvider fits the Provider signature (the optional
// fetch argument is only for tests).
const _check: Provider = anthropicProvider;
void _check;
