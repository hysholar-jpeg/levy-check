import { describe, expect, it } from "vitest";
import { z } from "zod";
import {
  AiUnavailableError,
  generateJSON,
  getAiConfig,
  isAiAvailable,
  type Provider,
} from "@/lib/ai";

const schema = z.object({ ok: z.boolean() });
const input = { system: "s", user: "u", schema };
const KEY = "sk-test-secret-value";
const enabledEnv = {
  AI_DISABLED: "false",
  AI_PROVIDER: "fake",
  AI_MODEL: "fake-model",
  AI_API_KEY: KEY,
};

async function codeOf(p: Promise<unknown>) {
  try {
    await p;
  } catch (err) {
    expect(err).toBeInstanceOf(AiUnavailableError);
    expect((err as Error).message).not.toContain(KEY);
    return (err as AiUnavailableError).code;
  }
  throw new Error("expected AiUnavailableError");
}

describe("getAiConfig", () => {
  it("treats AI as disabled unless AI_DISABLED is false (any letter case)", () => {
    expect(getAiConfig({}).disabled).toBe(true);
    expect(getAiConfig({ AI_DISABLED: "true" }).disabled).toBe(true);
    expect(getAiConfig({ AI_DISABLED: "no" }).disabled).toBe(true);
    expect(getAiConfig({ AI_DISABLED: "false" }).disabled).toBe(false);
    expect(getAiConfig({ AI_DISABLED: " FALSE " }).disabled).toBe(false);
  });
});

describe("generateJSON", () => {
  it("is unavailable by default (AI_DISABLED defaults to true)", async () => {
    expect(await codeOf(generateJSON(input, { env: {} }))).toBe("disabled");
    expect(isAiAvailable({ env: {} })).toBe(false);
  });

  it("is unavailable when provider, model or key is missing", async () => {
    const env = { ...enabledEnv, AI_API_KEY: "" };
    expect(await codeOf(generateJSON(input, { env }))).toBe("not_configured");
  });

  it("is unavailable when the provider has no implementation", async () => {
    expect(await codeOf(generateJSON(input, { env: enabledEnv, providers: {} }))).toBe(
      "provider_not_supported",
    );
  });

  it("returns validated JSON from the provider", async () => {
    const fake: Provider = async () => '```json\n{"ok": true}\n```';
    await expect(
      generateJSON(input, { env: enabledEnv, providers: { fake } }),
    ).resolves.toEqual({ ok: true });
    expect(isAiAvailable({ env: enabledEnv, providers: { fake } })).toBe(true);
  });

  it("retries once when the output does not match the schema", async () => {
    let calls = 0;
    const fake: Provider = async () => (++calls === 1 ? '{"ok": "yes"}' : '{"ok": false}');
    await expect(
      generateJSON(input, { env: enabledEnv, providers: { fake } }),
    ).resolves.toEqual({ ok: false });
    expect(calls).toBe(2);
  });

  it("gives up after two invalid answers", async () => {
    let calls = 0;
    const fake: Provider = async () => {
      calls++;
      return "not json";
    };
    expect(await codeOf(generateJSON(input, { env: enabledEnv, providers: { fake } }))).toBe(
      "invalid_output",
    );
    expect(calls).toBe(2);
  });

  it("times out and aborts a slow provider", async () => {
    let aborted = false;
    const fake: Provider = ({ signal }) =>
      new Promise((resolve) => {
        signal.addEventListener("abort", () => {
          aborted = true;
        });
        setTimeout(() => resolve('{"ok": true}'), 1_000);
      });
    expect(
      await codeOf(generateJSON(input, { env: enabledEnv, providers: { fake }, timeoutMs: 20 })),
    ).toBe("timeout");
    expect(aborted).toBe(true);
  });

  it("hides provider error details, including the key", async () => {
    const fake: Provider = async ({ apiKey }) => {
      throw new Error(`401 bad key ${apiKey}`);
    };
    expect(await codeOf(generateJSON(input, { env: enabledEnv, providers: { fake } }))).toBe(
      "provider_error",
    );
  });

  it("reports a timeout even when the provider rejects as soon as it is aborted", async () => {
    const fake: Provider = ({ signal }) =>
      new Promise((_, reject) => {
        signal.addEventListener("abort", () => reject(new Error("aborted")));
      });
    expect(
      await codeOf(generateJSON(input, { env: enabledEnv, providers: { fake }, timeoutMs: 20 })),
    ).toBe("timeout");
  });

  it("treats a non-string provider answer as invalid output, not a crash", async () => {
    const fake = (async () => null) as unknown as Provider;
    expect(await codeOf(generateJSON(input, { env: enabledEnv, providers: { fake } }))).toBe(
      "invalid_output",
    );
  });

  it("ignores AI_PROVIDER names inherited from Object.prototype", async () => {
    for (const name of ["constructor", "toString", "__proto__"]) {
      const env = { ...enabledEnv, AI_PROVIDER: name };
      expect(isAiAvailable({ env, providers: {} }), name).toBe(false);
      expect(await codeOf(generateJSON(input, { env, providers: {} })), name).toBe(
        "provider_not_supported",
      );
    }
  });

  it("accepts bare JSON even when a string inside it contains a code fence", async () => {
    const answer = JSON.stringify({ ok: true, note: "```pay now```" });
    const fake: Provider = async () => answer;
    const loose = generateJSON(
      { ...input, schema: z.object({ ok: z.boolean(), note: z.string() }) },
      { env: enabledEnv, providers: { fake } },
    );
    await expect(loose).resolves.toEqual({ ok: true, note: "```pay now```" });
  });

  it("accepts a fenced answer tagged JSON in any letter case", async () => {
    const fake: Provider = async () => '```JSON\n{"ok": true}\n```';
    await expect(
      generateJSON(input, { env: enabledEnv, providers: { fake } }),
    ).resolves.toEqual({ ok: true });
  });
});
