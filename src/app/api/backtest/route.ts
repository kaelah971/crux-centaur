import { buildBacktest } from "@/lib/backtest";
import { jsonError } from "@/lib/http";

export const dynamic = "force-dynamic";
export const maxDuration = 45;

export async function GET() {
  try {
    const data = await buildBacktest();
    return Response.json(data);
  } catch (err) {
    return jsonError(500, "BACKTEST_FAILED", err instanceof Error ? err.message : "Could not build the ended-thesis review.");
  }
}
