// Brevo email provider (lib/providers/brevo.ts). Only a mocked fetch: no network.
import { afterEach, describe, expect, it, vi } from "vitest";
import { BREVO_URL, SendError, sendEmail } from "@/lib/providers/brevo";

const KEY = "xkeysib-test-secret-key";
const input = {
  apiKey: KEY,
  from: "reports@example.org",
  to: "inbox@example.org",
  subject: "Request to confirm a levy demand",
  text: "To: Office\n\nThank you.",
};

afterEach(() => vi.useRealTimers());

function created(body: unknown = { messageId: "<202612182000.123@smtp-relay.mailin.fr>" }) {
  return vi.fn(async () => new Response(JSON.stringify(body), { status: 201 }));
}

function call(fetchMock: ReturnType<typeof vi.fn>): [string, RequestInit] {
  return fetchMock.mock.calls[0] as unknown as [string, RequestInit];
}

describe("sendEmail (Brevo)", () => {
  it("posts one plain-text email to the Brevo API and resolves with the messageId on 201", async () => {
    const fetchMock = created();
    const out = await sendEmail(input, fetchMock as unknown as typeof fetch);
    expect(out).toEqual({ id: "<202612182000.123@smtp-relay.mailin.fr>" });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = call(fetchMock);
    expect(url).toBe(BREVO_URL);
    expect(url).toBe("https://api.brevo.com/v3/smtp/email");
    expect(init.method).toBe("POST");
    expect(init.signal).toBeInstanceOf(AbortSignal);
    expect(init.headers).toEqual({
      "api-key": KEY,
      "content-type": "application/json",
      accept: "application/json",
    });
    expect(JSON.parse(String(init.body))).toEqual({
      sender: { name: "Levy Check", email: input.from },
      to: [{ email: input.to }],
      subject: input.subject,
      textContent: input.text,
    });
  });

  it("resolves with an empty id on any other 2xx, even without a messageId", async () => {
    const noId = vi.fn(async () => new Response("", { status: 202 }));
    expect(await sendEmail(input, noId as unknown as typeof fetch)).toEqual({ id: "" });
    const ok = vi.fn(async () => new Response(JSON.stringify({ messageId: 5 }), { status: 200 }));
    expect(await sendEmail(input, ok as unknown as typeof fetch)).toEqual({ id: "" });
  });

  it("puts the key only in the api-key header: not in the URL, the body or any other header", async () => {
    const fetchMock = created();
    await sendEmail({ ...input, replyTo: "desk@example.org" }, fetchMock as unknown as typeof fetch);
    const [url, init] = call(fetchMock);
    expect(url).not.toContain(KEY);
    expect(String(init.body)).not.toContain(KEY);
    const headers = init.headers as Record<string, string>;
    expect(headers["api-key"]).toBe(KEY);
    const others = Object.entries(headers).filter(([name]) => name !== "api-key");
    expect(JSON.stringify(others)).not.toContain(KEY);
    expect(headers).not.toHaveProperty("Authorization");
    expect(headers).not.toHaveProperty("authorization");
  });

  it("adds replyTo only when a reply-to address is given", async () => {
    const withReply = created();
    await sendEmail({ ...input, replyTo: "desk@example.org" }, withReply as unknown as typeof fetch);
    expect(JSON.parse(String(call(withReply)[1].body)).replyTo).toEqual({ email: "desk@example.org" });

    for (const replyTo of [undefined, null, ""]) {
      const without = created();
      await sendEmail({ ...input, replyTo }, without as unknown as typeof fetch);
      const body = JSON.parse(String(call(without)[1].body));
      expect(body, String(replyTo)).not.toHaveProperty("replyTo");
    }
  });

  it("adds a bcc copy only when a copy address is given", async () => {
    const withCopy = created();
    await sendEmail({ ...input, bcc: "desk@example.org" }, withCopy as unknown as typeof fetch);
    expect(JSON.parse(String(call(withCopy)[1].body)).bcc).toEqual([{ email: "desk@example.org" }]);

    for (const bcc of [undefined, null, ""]) {
      const without = created();
      await sendEmail({ ...input, bcc }, without as unknown as typeof fetch);
      const body = JSON.parse(String(call(without)[1].body));
      expect(body, String(bcc)).not.toHaveProperty("bcc");
    }
  });

  it("throws provider_error on a non-2xx answer, without the key, body or addresses", async () => {
    for (const status of [400, 401, 403, 429, 500]) {
      const fetchMock = vi.fn(
        async () =>
          new Response(JSON.stringify({ code: "unauthorized", message: `bad key ${KEY} for ${input.to}` }), {
            status,
          }),
      );
      const err = await sendEmail(input, fetchMock as unknown as typeof fetch).catch(
        (e: unknown) => e,
      );
      expect(err, String(status)).toBeInstanceOf(SendError);
      expect((err as SendError).code).toBe("provider_error");
      const message = (err as Error).message;
      for (const secret of [KEY, input.to, input.from, input.text, input.subject]) {
        expect(message).not.toContain(secret);
      }
    }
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

  it("never logs the key, the body or the addresses", async () => {
    const spies = (["log", "info", "warn", "error", "debug"] as const).map((m) =>
      vi.spyOn(console, m).mockImplementation(() => {}),
    );
    await sendEmail(input, created() as unknown as typeof fetch);
    await sendEmail(
      input,
      vi.fn(async () => new Response("no", { status: 500 })) as unknown as typeof fetch,
    ).catch(() => {});
    for (const spy of spies) {
      expect(spy).not.toHaveBeenCalled();
      spy.mockRestore();
    }
  });
});
