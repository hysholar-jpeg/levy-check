// The Anthropic provider builds the right Messages API request (no network).
import { describe, expect, it, vi } from "vitest";
import { PROVIDERS, type ProviderRequest } from "@/lib/ai";
import {
  ANTHROPIC_URL,
  ANTHROPIC_VERSION,
  anthropicProvider,
  buildAnthropicRequest,
} from "@/lib/providers/anthropic";

const KEY = "sk-ant-test-secret";

function req(over: Partial<ProviderRequest> = {}): ProviderRequest {
  return {
    system: "SYSTEM PROMPT",
    user: "USER TEXT",
    model: "claude-opus-5-5",
    apiKey: KEY,
    signal: new AbortController().signal,
    ...over,
  };
}

function okResponse(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "content-type": "application/json" },
  });
}

describe("anthropic provider", () => {
  it("is registered as PROVIDERS.anthropic", () => {
    expect(PROVIDERS.anthropic).toBe(anthropicProvider);
  });

  it("builds a Messages API request with the key in a header, not the body", () => {
    const { url, init } = buildAnthropicRequest(req());
    expect(url).toBe(ANTHROPIC_URL);
    expect(url).toBe("https://api.anthropic.com/v1/messages");
    expect(init.method).toBe("POST");
    const headers = init.headers as Record<string, string>;
    expect(headers["x-api-key"]).toBe(KEY);
    expect(headers["anthropic-version"]).toBe(ANTHROPIC_VERSION);
    expect(headers["content-type"]).toBe("application/json");
    expect(String(init.body)).not.toContain(KEY);

    const body = JSON.parse(String(init.body));
    expect(body.model).toBe("claude-opus-5-5");
    expect(body.system).toBe("SYSTEM PROMPT");
    expect(body.max_tokens).toBeGreaterThan(0);
    expect(body.output_config).toEqual({ effort: "low" });
    expect(body.messages).toEqual([
      { role: "user", content: [{ type: "text", text: "USER TEXT" }] },
    ]);
    // No sampling parameters (rejected by current API versions).
    expect(body.temperature).toBeUndefined();
  });

  it("opts into server-side refusal fallbacks on models that support them", () => {
    const { init } = buildAnthropicRequest(req());
    const headers = init.headers as Record<string, string>;
    expect(headers["anthropic-beta"]).toBe("server-side-fallback-2026-07-01");
    expect(JSON.parse(String(init.body)).fallbacks).toBe("default");

    const other = buildAnthropicRequest(req({ model: "claude-haiku-4-5" }));
    const otherHeaders = other.init.headers as Record<string, string>;
    const otherBody = JSON.parse(String(other.init.body));
    expect(otherHeaders["anthropic-beta"]).toBeUndefined();
    expect(otherBody.fallbacks).toBeUndefined();
    expect(otherBody.output_config).toBeUndefined();
  });

  it("sends the image as a base64 JPEG block before the text", () => {
    const { init } = buildAnthropicRequest(
      req({ image: { mimeType: "image/jpeg", base64: "AAAA" } }),
    );
    const body = JSON.parse(String(init.body));
    expect(body.messages[0].content).toEqual([
      { type: "image", source: { type: "base64", media_type: "image/jpeg", data: "AAAA" } },
      { type: "text", text: "USER TEXT" },
    ]);
  });

  it("passes the AbortSignal to fetch and returns the text blocks", async () => {
    const signal = new AbortController().signal;
    const fetchMock = vi.fn(async () =>
      okResponse({
        stop_reason: "end_turn",
        content: [
          { type: "thinking", thinking: "" },
          { type: "text", text: '{"ok":' },
          { type: "text", text: "true}" },
        ],
      }),
    );
    const out = await anthropicProvider(req({ signal }), fetchMock as unknown as typeof fetch);
    expect(out).toBe('{"ok":true}');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(ANTHROPIC_URL);
    expect(init.signal).toBe(signal);
  });

  it("throws without echoing the key or the response body on an HTTP error", async () => {
    const fetchMock = vi.fn(
      async () => new Response(`{"error":"bad key ${KEY}"}`, { status: 401 }),
    );
    const err = await anthropicProvider(req(), fetchMock as unknown as typeof fetch).catch(
      (e: unknown) => e,
    );
    expect(err).toBeInstanceOf(Error);
    expect((err as Error).message).toContain("401");
    expect((err as Error).message).not.toContain(KEY);
  });

  it("throws when the model refuses", async () => {
    const fetchMock = vi.fn(async () =>
      okResponse({ stop_reason: "refusal", content: [], stop_details: { type: "refusal" } }),
    );
    await expect(
      anthropicProvider(req(), fetchMock as unknown as typeof fetch),
    ).rejects.toThrow(/refus/);
  });
});
