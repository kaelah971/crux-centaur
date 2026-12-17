// Graveyard autopsy: what happened after Centaur ended its theses?
//
// Universe: real ended theses from Centaur (GET /v2/theses?state=ended, newest 50).
// For each directional standard thesis we measure the asset's move in the thesis's own
// direction from the first daily close after Centaur marked it ended → latest close
// (and → the following daily close). Negative = the thesis kept losing after it ended,
// i.e. the end / kill-switch was on the right side.
//
// No fabricated rows: theses whose asset has no public daily series stay in the sample with
// null returns and are reported in the errors list.

import "server-only";
import { aggregateBacktest, sideReturnPct } from "./book-engine";
import { describeCentaurError } from "./centaur";
import { fetchAssetsByIds, fetchEndedTheses } from "./hydrate";
import { getDailyCloseSeries } from "./market";
import type { AssetInfo, BacktestData, BacktestRow, ThesisSummary } from "./types";

const CACHE_TTL_MS = 10 * 60_000;
const ENDED_LIMIT = 50;
const DAY_MS = 24 * 3_600_000;

const g = globalThis as unknown as {
  __cruxBacktestCache?: { expiresAt: number; value: BacktestData };
};

async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T, index: number) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await fn(items[i], i);
    }
  });
  await Promise.all(workers);
  return out;
}

export async function buildBacktest(): Promise<BacktestData> {
  const hit = g.__cruxBacktestCache;
  if (hit && hit.expiresAt > Date.now()) return hit.value;

  const errors: string[] = [];
  let theses: ThesisSummary[] = [];
  try {
    const res = await fetchEndedTheses(ENDED_LIMIT);
    theses = res.data.theses ?? [];
  } catch (err) {
    errors.push(`Could not load ended theses from Centaur: ${describeCentaurError(err)}`);
    const empty: BacktestData = {
      generatedAt: new Date().toISOString(),
      windowEndedLimit: ENDED_LIMIT,
      rows: [],
      summary: aggregateBacktest([]),
      errors,
    };
    return empty;
  }

  const assetIds = theses
    .map((t) => t.assetId)
    .filter((id): id is number => typeof id === "number" && id > 0);
  const assetMap = await fetchAssetsByIds(assetIds).catch(() => new Map<number, AssetInfo>());

  // Fetch daily closes once per asset (concurrency 6 to stay polite to Yahoo / Hyperliquid).
  const seriesByAsset = new Map<number, { t: number; c: number }[]>();
  const uniqueAssetIds = Array.from(new Set(assetIds));
  await mapLimit(uniqueAssetIds, 6, async (assetId) => {
    const asset = assetMap.get(assetId);
    if (!asset || !asset.symbol || asset.symbol.startsWith("#")) return;
    try {
      const series = await getDailyCloseSeries(asset, 70);
      if (series.length > 0) seriesByAsset.set(assetId, series);
    } catch (err) {
      errors.push(`${asset.symbol}: ${describeCentaurError(err)}`);
    }
  });

  const rows: BacktestRow[] = theses.map((thesis) => {
    const assetId = thesis.assetId ?? 0;
    const asset = assetMap.get(assetId);
    const side = thesis.side === "short" ? "short" : thesis.side === "long" ? "long" : thesis.side;
    const directional = thesis.kind === "standard" && (side === "long" || side === "short");
    const endedAt = thesis.end?.at ?? null;
    const endMs = endedAt ? Date.parse(endedAt) : NaN;
    const series = Number.isFinite(endMs) ? seriesByAsset.get(assetId) : undefined;

    let returnSinceEndPct: number | null = null;
    let return1dAfterEndPct: number | null = null;
    if (directional && series && series.length > 0) {
      // First daily close at/after the end moment (no look-ahead: the close happens after the end).
      const start = series.find((c) => c.t >= endMs);
      const latest = series[series.length - 1];
      if (start && latest && start.t < latest.t) {
        returnSinceEndPct = sideReturnPct(side, start.c, latest.c);
      }
      const nextDay = series.find((c) => c.t >= endMs + DAY_MS);
      if (start && nextDay && nextDay.t > start.t) {
        return1dAfterEndPct = sideReturnPct(side, start.c, nextDay.c);
      }
    }

    return {
      thesisId: thesis.id,
      assetSymbol: asset?.symbol ?? `#${assetId}`,
      assetName: asset?.name ?? "Unknown asset",
      side,
      title: thesis.title,
      category: thesis.category ?? null,
      endReason: thesis.end?.reason ?? "ended",
      endedAt,
      backerCount: thesis.backerCount ?? 0,
      hasWrongIf: Boolean((thesis.wrongIf ?? "").trim()),
      directional,
      citations: thesis.end?.check?.citations?.length ?? 0,
      returnSinceEndPct,
      return1dAfterEndPct,
    };
  });

  // Rows with a real post-end move first (most useful), then newest ended; unpriced rows last.
  rows.sort((a, b) => {
    const pa = a.returnSinceEndPct != null ? 1 : 0;
    const pb = b.returnSinceEndPct != null ? 1 : 0;
    if (pb !== pa) return pb - pa;
    const ta = a.endedAt ? Date.parse(a.endedAt) : 0;
    const tb = b.endedAt ? Date.parse(b.endedAt) : 0;
    return tb - ta;
  });

  const value: BacktestData = {
    generatedAt: new Date().toISOString(),
    windowEndedLimit: ENDED_LIMIT,
    rows,
    summary: aggregateBacktest(rows),
    errors: errors.slice(0, 12),
  };
  g.__cruxBacktestCache = { expiresAt: Date.now() + CACHE_TTL_MS, value };
  return value;
}
