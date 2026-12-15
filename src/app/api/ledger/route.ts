import { jsonError } from "@/lib/http";
import { computeLedgerStats, sortLedgerNewestFirst } from "@/lib/ledger";
import { readState } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const state = await readState();
    return Response.json({
      entries: sortLedgerNewestFirst(state.ledger),
      stats: computeLedgerStats(state),
    });
  } catch (err) {
    return jsonError(500, "STORE_READ_FAILED", err instanceof Error ? err.message : "Could not read store.");
  }
}
