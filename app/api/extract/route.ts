// A1: read a photo or a message into fields. The verdict is decided later by
// lib/engine, never here. See lib/server/extract-handler.ts.
import { handleExtract } from "@/lib/server/extract-handler";

export async function POST(request: Request) {
  return handleExtract(request);
}
