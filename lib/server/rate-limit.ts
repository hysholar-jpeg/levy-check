// Simple in-memory rate limit per IP (BRIEF 7 guardrails, 8 checklist).
// One server instance only: on Vercel each instance keeps its own counts,
// which is enough to stop one phone or script from hammering the AI routes.
import "server-only";

export interface RateLimiter {
  /** True when the request is allowed (and counts it). */
  take(key: string, now?: number): boolean;
  /** True when take() would allow the request. Does not count it. */
  allows(key: string, now?: number): boolean;
  reset(): void;
}

export function createRateLimiter(limit: number, windowMs: number): RateLimiter {
  const hits = new Map<string, { start: number; count: number }>();
  const allows = (key: string, now: number) => {
    const entry = hits.get(key);
    return !entry || now - entry.start >= windowMs || entry.count < limit;
  };
  return {
    take(key, now = Date.now()) {
      // Drop old windows so the map cannot grow without end.
      if (hits.size > 5000) {
        for (const [k, v] of hits) if (now - v.start >= windowMs) hits.delete(k);
      }
      if (!allows(key, now)) return false;
      const entry = hits.get(key);
      if (!entry || now - entry.start >= windowMs) hits.set(key, { start: now, count: 1 });
      else entry.count++;
      return true;
    },
    allows(key, now = Date.now()) {
      return allows(key, now);
    },
    reset() {
      hits.clear();
    },
  };
}

/** The caller's IP as the platform reports it. Never stored or logged. */
export function clientKey(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim() || "unknown";
  return request.headers.get("x-real-ip")?.trim() || "unknown";
}

/**
 * Read a JSON body no larger than maxBytes. Returns the parsed value,
 * "too_large" or "bad_json". The body is never logged.
 */
export async function readJsonBody(
  request: Request,
  maxBytes: number,
): Promise<{ ok: true; value: unknown } | { ok: false; error: "too_large" | "bad_json" }> {
  const declared = Number(request.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > maxBytes) return { ok: false, error: "too_large" };
  let text: string;
  try {
    text = await request.text();
  } catch {
    return { ok: false, error: "bad_json" };
  }
  if (new TextEncoder().encode(text).length > maxBytes) return { ok: false, error: "too_large" };
  try {
    return { ok: true, value: JSON.parse(text) };
  } catch {
    return { ok: false, error: "bad_json" };
  }
}

export function jsonError(status: number, error: string, extra: Record<string, unknown> = {}) {
  return Response.json({ error, ...extra }, { status, headers: { "cache-control": "no-store" } });
}
