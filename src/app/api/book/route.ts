import { jsonError } from "@/lib/http";
import { buildBookMonitor } from "@/lib/monitor";
import { readState } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const state = await readState();
    const data = await buildBookMonitor(state);
    return Response.json(data);
  } catch (err) {
    return jsonError(500, "BOOK_MONITOR_FAILED", err instanceof Error ? err.message : "Could not build book monitor.");
  }
}
