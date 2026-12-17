import { jsonError } from "@/lib/http";
import { buildTrackRecord } from "@/lib/monitor";
import { readState } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const state = await readState();
    const data = await buildTrackRecord(state);
    return Response.json(data);
  } catch (err) {
    return jsonError(
      500,
      "TRACK_RECORD_FAILED",
      err instanceof Error ? err.message : "Could not build paper track record.",
    );
  }
}
