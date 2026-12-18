// Browser helper: ask the server once whether one-tap sending is set up.
import { afterEach, describe, expect, it, vi } from "vitest";
import { buildPickDemand } from "@/lib/check-session";
import {
  getReportStatus,
  parseReportStatus,
  parseSendResult,
  resetReportStatusForTests,
  sendReport,
} from "@/lib/report-status";
import { reportRequestBody } from "@/lib/report-email";

afterEach(() => resetReportStatusForTests());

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
  it("asks GET /api/report without caching, and only once when the answer is yes", async () => {
    const f = respond(200, { available: true });
    expect(await getReportStatus(f)).toBe(true);
    expect(await getReportStatus(f)).toBe(true);
    expect(f).toHaveBeenCalledTimes(1);
    const [url, init] = (f as unknown as ReturnType<typeof vi.fn>).mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/report");
    expect(init.cache).toBe("no-store");
    expect(init.method ?? "GET").toBe("GET");
  });

  it("is false when sending is not set up, and asks again next time", async () => {
    const f = respond(200, { available: false });
    expect(await getReportStatus(f)).toBe(false);
    expect(await getReportStatus(f)).toBe(false);
    expect(f).toHaveBeenCalledTimes(2);
  });

  it("is false on a server error", async () => {
    expect(await getReportStatus(respond(500, { error: "x" }))).toBe(false);
  });

  it("is false on a reply that is not JSON", async () => {
    const f = vi.fn(async () => new Response("<html>", { status: 200 })) as unknown as typeof fetch;
    expect(await getReportStatus(f)).toBe(false);
  });

  it("is false when offline", async () => {
    const f = vi.fn(async () => {
      throw new TypeError("offline");
    }) as unknown as typeof fetch;
    expect(await getReportStatus(f)).toBe(false);
  });
});

describe("parseSendResult", () => {
  it("is sent for a 200 with sent: true, inbox or office, and a known office", () => {
    expect(parseSendResult(200, { sent: true, to: "inbox", authority_id: "A-OMBUD" })).toEqual({
      kind: "sent",
      to: "inbox",
      authority_id: "A-OMBUD",
    });
    expect(parseSendResult(200, { sent: true, to: "office", authority_id: "A-KWIRS" })).toEqual({
      kind: "sent",
      to: "office",
      authority_id: "A-KWIRS",
    });
    expect(parseSendResult(200, { sent: true, to: "inbox", authority_id: "A-NOPE" })).toEqual({
      kind: "sent",
      to: "inbox",
      authority_id: null,
    });
  });

  it("is busy for 429 and failed for anything else", () => {
    expect(parseSendResult(429, { error: "busy" })).toEqual({ kind: "busy" });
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
        collector_type: "union_association",
        amount_ngn: 2000,
        frequency: null,
        receipt: null,
        place_type: null,
        lga: null,
      }),
      demand_name: null,
      date_iso: "2026-12-18",
    },
    "A-OMBUD",
  );

  it("posts the body as JSON to /api/report", async () => {
    const f = respond(200, { sent: true, to: "inbox", authority_id: "A-OMBUD" });
    expect(await sendReport(body, f)).toEqual({
      kind: "sent",
      to: "inbox",
      authority_id: "A-OMBUD",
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
