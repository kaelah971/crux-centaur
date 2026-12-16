// Live OHLC candles for the Terminal chart and Home market chart.
// Crypto: Hyperliquid public candles. Listed assets: Yahoo Finance chart API.

import type { NextRequest } from "next/server";
import { fetchAssetsByIds } from "@/lib/hydrate";
import { jsonError } from "@/lib/http";
import {
  MarketDataError,
  getMarketChart,
  parseChartTf,
} from "@/lib/market";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const assetId = Number(sp.get("assetId"));
  if (!Number.isInteger(assetId) || assetId <= 0) {
    return jsonError(400, "INVALID_ASSET_ID", "assetId must be a positive integer.");
  }
  const tf = parseChartTf(sp.get("tf"));
  try {
    const assets = await fetchAssetsByIds([assetId]);
    const asset = assets.get(assetId);
    if (!asset) return jsonError(404, "ASSET_NOT_FOUND", "Asset was not found in Centaur.");
    const chart = await getMarketChart(asset, tf);
    return Response.json(chart, {
      headers: { "cache-control": "public, s-maxage=20, stale-while-revalidate=40" },
    });
  } catch (err) {
    if (err instanceof MarketDataError) {
      return jsonError(502, err.code, err.message);
    }
    return jsonError(502, "CHART_FAILED", "Live chart data is unavailable right now.");
  }
}
