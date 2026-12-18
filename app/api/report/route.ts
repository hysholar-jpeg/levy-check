// One-tap report sending. GET says only whether sending is set up (true or
// false: no provider, key or address). POST sends a report: see
// lib/server/report-handler.ts.
import { connection } from "next/server";
import { handleReport, isReportSendingAvailable } from "@/lib/server/report-handler";

export async function GET() {
  // Wait for a real request so the answer reflects the server's settings now,
  // not the settings at build time.
  await connection();
  return Response.json(
    { available: isReportSendingAvailable() },
    { headers: { "cache-control": "no-store" } },
  );
}

export async function POST(request: Request) {
  return handleReport(request);
}
