// Resend email provider (lib/providers/resend.ts). Only a mocked fetch: no network.
import { afterEach, describe, expect, it, vi } from "vitest";
import { RESEND_URL, SendError, sendEmail } from "@/lib/providers/resend";

const KEY = "re_test_secret_key";
const input = {
  apiKey: KEY,
  from: "Levy Check <reports@example.org>",
  to: "inbox@example.org",
  subject: "Request to confirm a levy demand",
  text: "To: Office\n\nThank you.",
};

afterEach(() => vi.useRealTimers());

describe("sendEmail", () => {
  it("posts to the Resend emails API with the key only in the Authorization header", async () => {
    const fetchMock = vi.fn(
      async () => new Response(JSON.stringify({ id: "email-123" }), { status: 200 }),
    );
    const out = await sendEmail(input, fetchMock as unknown as typeof fetch);
    expect(out).toEqual({ id: "email-123" });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(RESEND_URL);
    expect(url).toBe("https://api.resend.com/emails");
    expect(url).not.toContain(KEY);
    expect(init.method).toBe("POST");
    expect(init.signal).toBeInstanceOf(AbortSignal);

    const headers = init.headers as Record<string, string>;
    expect(headers.Authorization).toBe(`Bearer ${KEY}`);
    expect(headers["content-type"]).toBe("application/json");
    const otherHeaders = Object.entries(headers).filter(([name]) => name !== "Authorization");
    expect(JSON.stringify(otherHeaders)).not.toContain(KEY);

    const body = String(init.body);
    expect(body).not.toContain(KEY);
    expect(JSON.parse(body)).toEqual({
      from: input.from,
      to: [input.to],
      subject: input.subject,
      text: input.text,
    });
  });

  it("throws provider_error on a non-2xx answer, without the key, body or addresses", async () => {
    const fetchMock = vi.fn(
      async () =>
        new Response(JSON.stringify({ message: `bad key ${KEY} for ${input.to}` }), {
          status: 403,
        }),
    );
    const err = await sendEmail(input, fetchMock as unknown as typeof fetch).catch(
      (e: unknown) => e,
    );
    expect(err).toBeInstanceOf(SendError);
    expect((err as SendError).code).toBe("provider_error");
    const message = (err as Error).message;
    expect(message).not.toContain(KEY);
    expect(message).not.toContain(input.to);
    expect(message).not.toContain(input.from);
    expect(message).not.toContain(input.text);
  });

  it("throws provider_error when the network fails", async () => {
    const fetchMock = vi.fn(async () => {
      throw new TypeError("fetch failed");
    });
    const err = await sendEmail(input, fetchMock as unknown as typeof fetch).catch(
      (e: unknown) => e,
    );
    expect(err).toBeInstanceOf(SendError);
    expect((err as SendError).code).toBe("provider_error");
  });

  it("gives up after 10 seconds with a timeout error", async () => {
    vi.useFakeTimers();
    let aborted = false;
    const fetchMock = vi.fn(
      (_url: string, init: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init.signal!.addEventListener("abort", () => {
            aborted = true;
            reject(new DOMException("The operation was aborted.", "AbortError"));
          });
        }),
    );
    const result = sendEmail(input, fetchMock as unknown as typeof fetch).catch(
      (e: unknown) => e,
    );
    await vi.advanceTimersByTimeAsync(9_999);
    expect(aborted).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    const err = await result;
    expect(aborted).toBe(true);
    expect(err).toBeInstanceOf(SendError);
    expect((err as SendError).code).toBe("timeout");
  });
});
