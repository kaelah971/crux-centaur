import type { NextRequest } from "next/server";
import { jsonError } from "@/lib/http";
import {
  buildTraderReplay,
  MAX_REPLAY_TRADERS,
  TraderReplayError,
  validateReplayInput,
} from "@/lib/trader-replay";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

function numParam(raw: string | null, fallback: number): number {
  if (raw == null || raw.trim() === "") return fallback;
  const n = Number(raw);
  return Number.isFinite(n) ? n : NaN;
}

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const handles = (sp.get("traders") ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, MAX_REPLAY_TRADERS + 1);
  const holdDays = numParam(sp.get("hold"), 7);
  const stopLossPct = numParam(sp.get("sl"), 10);
  const sizePct = numParam(sp.get("size"), 25);
  if (!Number.isFinite(holdDays) || !Number.isFinite(stopLossPct) || !Number.isFinite(sizePct)) {
    return jsonError(400, "INVALID_PARAMS", "hold, sl and size must be numbers.");
  }

  try {
    validateReplayInput({ handles, holdDays, stopLossPct, sizePct });
    const data = await buildTraderReplay({ handles, holdDays, stopLossPct, sizePct });
    return Response.json(data);
  } catch (err) {
    if (err instanceof TraderReplayError) {
      return jsonError(err.status, err.code, err.message);
    }
    return jsonError(
      502,
      "REPLAY_FAILED",
      err instanceof Error ? err.message : "Could not build the trader replay.",
    );
  }
}
