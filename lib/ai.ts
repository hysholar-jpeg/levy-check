// The single AI adapter (BRIEF section 7). Server side only: importing this
// file from a Client Component fails the build, so the key can never reach
// the browser (AGENTS.md hard rule 4).
//
// AI never decides a verdict. It only reads text or photos into fields (A1)
// and drafts messages (A2). Every caller must handle AiUnavailableError and
// fall back to the typed form or the template (AGENTS.md hard rule 9).
import "server-only";
import type { z } from "zod";
import { anthropicProvider } from "./providers/anthropic";

export type AiErrorCode =
  | "disabled" // AI_DISABLED is not "false"
  | "not_configured" // provider, model or key missing
  | "provider_not_supported" // no implementation for AI_PROVIDER yet
  | "timeout"
  | "invalid_output" // output failed schema validation twice
  | "provider_error";

const MESSAGES: Record<AiErrorCode, string> = {
  disabled: "AI unavailable: AI_DISABLED is true.",
  not_configured:
    "AI unavailable: AI_PROVIDER, AI_MODEL and AI_API_KEY must all be set.",
  provider_not_supported:
    "AI unavailable: no implementation for this AI_PROVIDER yet.",
  timeout: "AI unavailable: the model did not answer in time.",
  invalid_output: "AI unavailable: the model's answer did not match the schema.",
  provider_error: "AI unavailable: the model provider returned an error.",
};

/** Messages never contain the key, the prompt or the image. */
export class AiUnavailableError extends Error {
  readonly code: AiErrorCode;
  constructor(code: AiErrorCode) {
    super(MESSAGES[code]);
    this.name = "AiUnavailableError";
    this.code = code;
  }
}

export interface AiImage {
  /** Already downscaled and re-encoded as JPEG in the browser. */
  mimeType: "image/jpeg";
  base64: string;
}

export interface GenerateJSONInput<T> {
  system: string;
  user: string;
  image?: AiImage;
  schema: z.ZodType<T>;
}

export interface ProviderRequest {
  system: string;
  user: string;
  image?: AiImage;
  model: string;
  apiKey: string;
  signal: AbortSignal;
}

/** A provider returns the model's raw text, which should be JSON. */
export type Provider = (req: ProviderRequest) => Promise<string>;

/**
 * Provider implementations, keyed by AI_PROVIDER. Set AI_PROVIDER=anthropic
 * (plus AI_MODEL, AI_API_KEY and AI_DISABLED=false) to turn AI on.
 */
export const PROVIDERS: Record<string, Provider> = {
  anthropic: anthropicProvider,
};

type Env = Record<string, string | undefined>;

export interface AiConfig {
  disabled: boolean;
  provider: string | null;
  model: string | null;
  hasKey: boolean;
}

/** AI is off unless AI_DISABLED is "false" (any letter case, spaces trimmed). */
export function getAiConfig(env: Env = process.env): AiConfig {
  return {
    disabled: env.AI_DISABLED?.trim().toLowerCase() !== "false",
    provider: env.AI_PROVIDER?.trim() || null,
    model: env.AI_MODEL?.trim() || null,
    hasKey: Boolean(env.AI_API_KEY?.trim()),
  };
}

export interface GenerateDeps {
  env?: Env;
  providers?: Record<string, Provider>;
  timeoutMs?: number;
}

const DEFAULT_TIMEOUT_MS = 20_000;

/** True when a call to generateJSON could reach a model. */
export function isAiAvailable(deps: GenerateDeps = {}): boolean {
  const config = getAiConfig(deps.env);
  const providers = deps.providers ?? PROVIDERS;
  return (
    !config.disabled &&
    config.hasKey &&
    config.model !== null &&
    config.provider !== null &&
    Object.hasOwn(providers, config.provider)
  );
}

/**
 * Ask the model for JSON matching `schema`. Validates the answer, retries
 * once on invalid output, times out after 20 seconds. Throws
 * AiUnavailableError on every failure so callers can fall back.
 */
export async function generateJSON<T>(
  input: GenerateJSONInput<T>,
  deps: GenerateDeps = {},
): Promise<T> {
  const env = deps.env ?? process.env;
  const providers = deps.providers ?? PROVIDERS;
  const timeoutMs = deps.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const config = getAiConfig(env);

  if (config.disabled) throw new AiUnavailableError("disabled");
  if (!config.provider || !config.model || !config.hasKey) {
    throw new AiUnavailableError("not_configured");
  }
  // Own keys only: "constructor" or "toString" must not count as a provider.
  if (!Object.hasOwn(providers, config.provider)) {
    throw new AiUnavailableError("provider_not_supported");
  }
  const provider = providers[config.provider];

  const apiKey = env.AI_API_KEY!.trim();
  for (let attempt = 0; attempt < 2; attempt++) {
    const raw = await callWithTimeout(provider, {
      system: input.system,
      user: input.user,
      image: input.image,
      model: config.model,
      apiKey,
      timeoutMs,
    });
    if (typeof raw !== "string") continue;
    const parsed = input.schema.safeParse(parseJsonLoose(raw));
    if (parsed.success) return parsed.data;
  }
  throw new AiUnavailableError("invalid_output");
}

async function callWithTimeout(
  provider: Provider,
  req: Omit<ProviderRequest, "signal"> & { timeoutMs: number },
): Promise<string> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      // Reject first: abort listeners run synchronously and must not win the race.
      reject(new AiUnavailableError("timeout"));
      controller.abort();
    }, req.timeoutMs);
  });
  try {
    const { timeoutMs: _unused, ...rest } = req;
    void _unused;
    return await Promise.race([
      provider({ ...rest, signal: controller.signal }),
      timeout,
    ]);
  } catch (err) {
    if (err instanceof AiUnavailableError) throw err;
    throw new AiUnavailableError("provider_error");
  } finally {
    clearTimeout(timer);
  }
}

/** Accept bare JSON, or a whole answer wrapped in a ```json fence. */
function parseJsonLoose(raw: string): unknown {
  const bare = tryParse(raw.trim());
  if (bare !== undefined) return bare;
  const fenced = raw.match(/^\s*```(?:json)?\s*([\s\S]*?)\s*```\s*$/i);
  return fenced ? tryParse(fenced[1]) : undefined;
}

function tryParse(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}
