// A2: draft a complaint with AI. On any failure it answers 503 and the client
// uses the template in lib/complaint.ts. See lib/server/complaint-handler.ts.
import { handleComplaint } from "@/lib/server/complaint-handler";

export async function POST(request: Request) {
  return handleComplaint(request);
}
