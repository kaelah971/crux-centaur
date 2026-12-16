// Live quotes, 24h movers and theme moves built from real market data.
// Positioning, theses and trader stats behind the themes still come from Centaur.

import { MarketDataError, getMarketOverview } from "@/lib/market";
import { buildRadarData } from "@/lib/hydrate";
import { jsonError } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const radar = await buildRadarData();
    const overview = await getMarketOverview(radar);
    return Response.json(overview, {
      headers: { "cache-control": "public, s-maxage=20, stale-while-revalidate=40" },
    });
  } catch (err) {
    const message =
      err instanceof MarketDataError ? err.message : "Live market data is unavailable right now.";
    return jsonError(502, "MARKET_OVERVIEW_FAILED", message);
  }
}
