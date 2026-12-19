// Browser helper: ask the server once whether one-tap sending is set up.
import { afterEach, describe, expect, it, vi } from "vitest";
import { buildPickDemand } from "@/lib/check-session";
import {
  STATUS_TIMEOUT_MS,
  getReportStatus,
  parseReportStatus,
  parseSendResult,
  resetReportStatusForTests,
  sendReport,
} from "@/lib/report-status";
import { reportRequestBody } from "@/lib/report-email";

afterEach(() => {
  resetReportStatusForTests();
  vi.useRealTimers();
});

const respond = (status: number, body: unknown) =>
  vi.fn(async () => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch;

describe("parseReportStatus", () => {
  it("is true only for available: true", () => {
    expect(parseReportStatus({ available: true })).toBe(true);
    expect(parseReportStatus({ available: "true" })).toBe(false);
    expect(parseReportStatus({ available: 1 })).toBe(false);
    expect(parseReportStatus({})).toBe(false);
    expect(parseReportStatus(null)).toBe(false);
    expect(parseReportStatus("available")).toBe(false);
  });
});

describe("getReportStatus", () => {
  it("asks GET /api/report without caching, and only once when the answer is available", async () => {
    const f = respond(200, { available: true });
    expect(await getReportStatus(f)).toBe("available");
    expect(await getReportStatus(f)).toBe("available");
    expect(f).toHaveBeenCalledTimes(1);
    const [url, init] = (f as unknown as ReturnType<typeof vi.fn>).mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/report");
    expect(init.cache).toBe("no-store");
    expect(init.method ?? "GET").toBe("GET");
    expect(init.signal).toBeInstanceOf(AbortSignal);
  });

  it("is unavailable when sending is not set up, and asks again next time", async () => {
    const f = respond(200, { available: false });
    expect(await getReportStatus(f)).toBe("unavailable");
    expect(await getReportStatus(f)).toBe("unavailable");
    expect(f).toHaveBeenCalledTimes(2);
  });

  it("is unavailable on a server error", async () => {
    expect(await getReportStatus(respond(500, { error: "x" }))).toBe("unavailable");
  });

  it("is unavailable on a reply that is not JSON", async () => {
    const f = vi.fn(async () => new Response("<html>", { status: 200 })) as unknown as typeof fetch;
    expect(await getReportStatus(f)).toBe("unavailable");
  });

  it("is unavailable when offline", async () => {
    const f = vi.fn(async () => {
      throw new TypeError("offline");
    }) as unknown as typeof fetch;
    expect(await getReportStatus(f)).toBe("unavailable");
  });

  it("gives up after 5 seconds and counts as unavailable, even if the request never answers", async () => {
    expect(STATUS_TIMEOUT_MS).toBe(5_000);
    vi.useFakeTimers();
    let aborted = false;
    // Never answers, and ignores the abort: the timer alone must end the wait.
    const hang = vi.fn((_url: string, init: RequestInit) => {
      init.signal!.addEventListener("abort", () => {
        aborted = true;
      });
      return new Promise<Response>(() => {});
    }) as unknown as typeof fetch;
    let result: string | null = null;
    void getReportStatus(hang).then((status) => {
      result = status;
    });
    await vi.advanceTimersByTimeAsync(4_999);
    expect(result).toBeNull();
    await vi.advanceTimersByTimeAsync(1);
    expect(result).toBe("unavailable");
    expect(aborted).toBe(true);
    // Asks again next time.
    const f = respond(200, { available: true });
    expect(await getReportStatus(f)).toBe("available");
  });

  it("an answer just before 5 seconds still counts", async () => {
    vi.useFakeTimers();
    const slow = vi.fn(
      () =>
        new Promise<Response>((resolve) =>
          setTimeout(() => resolve(new Response(JSON.stringify({ available: true }))), 4_900),
        ),
    ) as unknown as typeof fetch;
    const status = getReportStatus(slow);
    await vi.advanceTimersByTimeAsync(4_900);
    expect(await status).toBe("available");
  });
});

describe("parseSendResult", () => {
  it("is sent for a 200 with sent: true, inbox or office, and a known office", () => {
    expect(parseSendResult(200, { sent: true, to: "inbox", authority_id: "A-OMBUD" })).toEqual({
      kind: "sent",
      to: "inbox",
      authority_id: "A-OMBUD",
      ref: null,
    });
    expect(parseSendResult(200, { sent: true, to: "office", authority_id: "A-KWIRS" })).toEqual({
      kind: "sent",
      to: "office",
      authority_id: "A-KWIRS",
      ref: null,
    });
    expect(parseSendResult(200, { sent: true, to: "inbox", authority_id: "A-NOPE" })).toEqual({
      kind: "sent",
      to: "inbox",
      authority_id: null,
      ref: null,
    });
  });

  it("returns the reference number when it is in the LC-YYMMDD-XXXX format", () => {
    expect(
      parseSendResult(200, { sent: true, to: "inbox", authority_id: "A-OMBUD", ref: "LC-261219-4F7K" }),
    ).toEqual({ kind: "sent", to: "inbox", authority_id: "A-OMBUD", ref: "LC-261219-4F7K" });
  });

  it("still counts as sent with no ref, or a ref in any other form (then ref is null)", () => {
    for (const ref of [
      undefined,
      null,
      42,
      "",
      "LC-261219-4F7",
      "LC-261219-0F7K",
      "lc-261219-4f7k",
      "LC-261219-4F7K\n<b>",
      "<script>alert(1)</script>",
      ["LC-261219-4F7K"],
    ]) {
      expect(
        parseSendResult(200, { sent: true, to: "inbox", authority_id: "A-OMBUD", ref }),
        JSON.stringify(ref),
      ).toEqual({ kind: "sent", to: "inbox", authority_id: "A-OMBUD", ref: null });
    }
  });

  it("is busy for 429 and failed for anything else", () => {
    expect(parseSendResult(429, { error: "busy", scope: "phone" })).toEqual({ kind: "busy" });
    expect(parseSendResult(429, { error: "busy" })).toEqual({ kind: "busy" });
    // Every phone together hit the limit: not this phone's fault.
    expect(parseSendResult(429, { error: "busy", scope: "all" })).toEqual({ kind: "busy_all" });
    for (const [status, body] of [
      [500, { error: "x" }],
      [502, { error: "send_failed" }],
      [503, { error: "not_configured" }],
      [400, { error: "not_reportable" }],
      [200, null],
      [200, { sent: false, to: "inbox" }],
      [200, { sent: true, to: "someone@example.com" }],
    ] as const) {
      expect(parseSendResult(status, body), `${status} ${JSON.stringify(body)}`).toEqual({
        kind: "failed",
      });
    }
  });
});

describe("sendReport", () => {
  const body = reportRequestBody(
    {
      demand: buildPickDemand({
        demand_kind: "road_sticker",
        amount_ngn: 2000,
      }),
      date_iso: "2026-12-18",
    },
    "A-OMBUD",
  );

  it("posts the body as JSON to /api/report", async () => {
    const f = respond(200, { sent: true, to: "inbox", authority_id: "A-OMBUD", ref: "LC-261218-ABCD" });
    expect(await sendReport(body, f)).toEqual({
      kind: "sent",
      to: "inbox",
      authority_id: "A-OMBUD",
      ref: "LC-261218-ABCD",
    });
    const [url, init] = (f as unknown as ReturnType<typeof vi.fn>).mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/report");
    expect(init.method).toBe("POST");
    expect(JSON.parse(String(init.body))).toEqual(body);
  });

  it("is busy on 429 and failed on 500, on a non-JSON reply or offline", async () => {
    expect(await sendReport(body, respond(429, { error: "busy" }))).toEqual({ kind: "busy" });
    expect(await sendReport(body, respond(500, { error: "x" }))).toEqual({ kind: "failed" });
    const html = vi.fn(async () => new Response("<html>", { status: 200 })) as unknown as typeof fetch;
    expect(await sendReport(body, html)).toEqual({ kind: "failed" });
    const offline = vi.fn(async () => {
      throw new TypeError("offline");
    }) as unknown as typeof fetch;
    expect(await sendReport(body, offline)).toEqual({ kind: "failed" });
  });

  it("gives up after the timeout", async () => {
    const hang = vi.fn(
      (_url: string, init: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init.signal!.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")));
        }),
    ) as unknown as typeof fetch;
    expect(await sendReport(body, hang, 5)).toEqual({ kind: "failed" });
  });
});
