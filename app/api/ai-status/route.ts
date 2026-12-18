// Tells the browser whether AI is switched on, so it can skip AI calls when it
// is off. It answers only true or false: no provider, model or key details.
import { connection } from "next/server";
import { isAiAvailable } from "@/lib/ai";

export async function GET() {
  // Wait for a real request so the answer reflects the server's settings now,
  // not the settings at build time.
  await connection();
  return Response.json(
    { available: isAiAvailable() },
    { headers: { "cache-control": "no-store" } },
  );
}
