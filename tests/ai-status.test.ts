import { afterEach, describe, expect, it, vi } from "vitest";
import { getAiStatus, parseAiStatus, resetAiStatusForTests } from "@/lib/ai-status";

afterEach(() => resetAiStatusForTests());

const respond = (status: number, body: unknown) =>
  vi.fn(async () => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch;

describe("parseAiStatus", () => {
  it("is true only for available: true", () => {
    expect(parseAiStatus({ available: true })).toBe(true);
    expect(parseAiStatus({ available: "true" })).toBe(false);
    expect(parseAiStatus({})).toBe(false);
    expect(parseAiStatus(null)).toBe(false);
  });
});

describe("getAiStatus", () => {
  it("returns true when the server says AI is on, and asks only once", async () => {
    const f = respond(200, { available: true });
    expect(await getAiStatus(f)).toBe(true);
    expect(await getAiStatus(f)).toBe(true);
    expect(f).toHaveBeenCalledTimes(1);
  });

  it("returns false when AI is off", async () => {
    expect(await getAiStatus(respond(200, { available: false }))).toBe(false);
  });

  it("returns false on a server error", async () => {
    expect(await getAiStatus(respond(500, { error: "x" }))).toBe(false);
  });

  it("returns false when offline", async () => {
    const f = vi.fn(async () => {
      throw new TypeError("offline");
    }) as unknown as typeof fetch;
    expect(await getAiStatus(f)).toBe(false);
  });
});
