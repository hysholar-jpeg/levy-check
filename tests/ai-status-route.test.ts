import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/server", () => ({ connection: async () => {} }));

afterEach(() => vi.unstubAllEnvs());

describe("GET /api/ai-status", () => {
  it("says false when AI_DISABLED is not 'false'", async () => {
    vi.stubEnv("AI_DISABLED", "true");
    const { GET } = await import("@/app/api/ai-status/route");
    const res = await GET();
    expect(await res.json()).toEqual({ available: false });
    expect(res.headers.get("cache-control")).toBe("no-store");
  });

  it("says false when enabled but no key is set", async () => {
    vi.stubEnv("AI_DISABLED", "false");
    vi.stubEnv("AI_PROVIDER", "anthropic");
    vi.stubEnv("AI_MODEL", "some-model");
    vi.stubEnv("AI_API_KEY", "");
    const { GET } = await import("@/app/api/ai-status/route");
    expect(await (await GET()).json()).toEqual({ available: false });
  });

  it("says true when enabled with provider, model and key, and never leaks them", async () => {
    vi.stubEnv("AI_DISABLED", "false");
    vi.stubEnv("AI_PROVIDER", "anthropic");
    vi.stubEnv("AI_MODEL", "some-model");
    vi.stubEnv("AI_API_KEY", "test-key-not-real");
    const { GET } = await import("@/app/api/ai-status/route");
    const text = await (await GET()).text();
    expect(JSON.parse(text)).toEqual({ available: true });
    expect(text).not.toContain("test-key-not-real");
    expect(text).not.toContain("some-model");
  });
});
