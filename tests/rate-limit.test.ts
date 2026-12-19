// In-memory rate limiter (lib/server/rate-limit.ts).
import { describe, expect, it } from "vitest";
import { createRateLimiter } from "@/lib/server/rate-limit";

describe("createRateLimiter", () => {
  it("allows `limit` takes per window for each key, then says no until the window ends", () => {
    const limiter = createRateLimiter(2, 1_000);
    expect(limiter.take("a", 0)).toBe(true);
    expect(limiter.take("a", 10)).toBe(true);
    expect(limiter.take("a", 20)).toBe(false);
    expect(limiter.take("b", 20)).toBe(true);
    expect(limiter.take("a", 1_000)).toBe(true);
  });

  it("allows() answers like take() would, without counting", () => {
    const limiter = createRateLimiter(2, 1_000);
    for (let i = 0; i < 5; i++) expect(limiter.allows("a", 0)).toBe(true);
    limiter.take("a", 0);
    expect(limiter.allows("a", 1)).toBe(true);
    limiter.take("a", 1);
    expect(limiter.allows("a", 2)).toBe(false);
    expect(limiter.allows("b", 2)).toBe(true);
    expect(limiter.allows("a", 1_000)).toBe(true);
    limiter.reset();
    expect(limiter.allows("a", 2)).toBe(true);
  });
});
