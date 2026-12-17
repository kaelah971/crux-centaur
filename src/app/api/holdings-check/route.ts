import type { NextRequest } from "next/server";
import { HoldingInputError, buildHoldingCheck } from "@/lib/holdings";
import { jsonError } from "@/lib/http";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const symbol = sp.get("symbol") ?? sp.get("ticker");
  const assetRaw = sp.get("asset") ?? sp.get("assetId");
  const assetId = assetRaw && /^\d+$/.test(assetRaw.trim()) ? Number(assetRaw.trim()) : null;
  if (!symbol && assetId == null) {
    return jsonError(400, "MISSING_SYMBOL", "Pass ?symbol=BTC (or ?asset=<assetId>).");
  }
  try {
    const data = await buildHoldingCheck({ symbol, assetId });
    return Response.json(data);
  } catch (err) {
    if (err instanceof HoldingInputError) return jsonError(err.status, err.code, err.message);
    return jsonError(
      502,
      "HOLDINGS_CHECK_FAILED",
      err instanceof Error ? err.message : "Could not check this holding.",
    );
  }
}
