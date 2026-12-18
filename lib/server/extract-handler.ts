// POST /api/extract (BRIEF 7, A1). Kept out of the route file so tests can
// pass a fake provider. Never logs the body, the text or the image.
import "server-only";
import { z } from "zod";
import { AiUnavailableError, generateJSON, type GenerateDeps } from "../ai";
import {
  A1_SYSTEM,
  ExtractSchema,
  PHOTO_USER_MESSAGE,
  buildTextUserMessage,
  toCheckInput,
} from "../extract";
import { MAX_IMAGE_BYTES, MAX_TEXT_CHARS } from "../limits";
import {
  clientKey,
  createRateLimiter,
  jsonError,
  readJsonBody,
  type RateLimiter,
} from "./rate-limit";

/** Base64 of a 4 MB image is about 5.6 MB; allow a little for the JSON around it. */
const MAX_BODY_BYTES = Math.ceil((MAX_IMAGE_BYTES * 4) / 3) + 16 * 1024;

export const extractLimiter = createRateLimiter(10, 60_000);

const Body = z
  .object({
    text: z.string().optional(),
    image: z.string().optional(),
  })
  .strict()
  .refine((b) => (b.text === undefined) !== (b.image === undefined), {
    message: "Send either text or image",
  });

const BASE64 = /^[A-Za-z0-9+/]+={0,2}$/;

/** Decode a base64 JPEG. Accepts a "data:image/jpeg;base64," prefix. */
function decodeJpeg(
  input: string,
): { ok: true; base64: string } | { ok: false; status: 400 | 413 } {
  const base64 = input.replace(/^data:image\/jpeg;base64,/, "").replace(/\s/g, "");
  if (base64.length === 0 || base64.length % 4 !== 0 || !BASE64.test(base64)) {
    return { ok: false, status: 400 };
  }
  const padding = base64.endsWith("==") ? 2 : base64.endsWith("=") ? 1 : 0;
  if ((base64.length / 4) * 3 - padding > MAX_IMAGE_BYTES) return { ok: false, status: 413 };
  const bytes = Buffer.from(base64, "base64");
  // JPEG files start with FF D8 FF.
  if (bytes.length < 3 || bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) {
    return { ok: false, status: 400 };
  }
  return { ok: true, base64 };
}

export interface ExtractDeps {
  ai?: GenerateDeps;
  limiter?: RateLimiter;
}

export async function handleExtract(request: Request, deps: ExtractDeps = {}) {
  const limiter = deps.limiter ?? extractLimiter;
  if (!limiter.take(clientKey(request))) return jsonError(429, "rate_limited");

  const body = await readJsonBody(request, MAX_BODY_BYTES);
  if (!body.ok) return body.error === "too_large" ? jsonError(413, "too_large") : jsonError(400, "bad_request");

  const parsed = Body.safeParse(body.value);
  if (!parsed.success) return jsonError(400, "bad_request");

  let user: string;
  let image: { mimeType: "image/jpeg"; base64: string } | undefined;
  let source: "photo" | "text";
  if (parsed.data.text !== undefined) {
    const text = parsed.data.text.trim();
    if (text.length === 0) return jsonError(400, "bad_request");
    if (text.length > MAX_TEXT_CHARS) return jsonError(413, "too_large");
    user = buildTextUserMessage(text);
    source = "text";
  } else {
    const decoded = decodeJpeg(parsed.data.image!);
    if (!decoded.ok) {
      return decoded.status === 413 ? jsonError(413, "too_large") : jsonError(400, "bad_request");
    }
    image = { mimeType: "image/jpeg", base64: decoded.base64 };
    user = PHOTO_USER_MESSAGE;
    source = "photo";
  }

  try {
    const extract = await generateJSON(
      { system: A1_SYSTEM, user, image, schema: ExtractSchema },
      deps.ai,
    );
    return Response.json(
      { extract, check: toCheckInput(extract, source) },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (err) {
    if (err instanceof AiUnavailableError) {
      return jsonError(503, "ai_unavailable", { code: err.code });
    }
    return jsonError(503, "ai_unavailable", { code: "provider_error" });
  }
}
