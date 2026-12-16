// Server-side view models for the Home pulse, theme bars and the theses hub.
// Everything here is derived from the live Centaur hydration — no invented prices,
// no mock series. Charts are explicitly labelled with the real metric they show.

import "server-only";
import type {
  AssetInfo,
  AssetSignals,
  MarketRegime,
  RadarData,
  RadarItem,
  ThesisSummary,
} from "./types";
import {
  assetMarket,
  MARKET_LABEL,
  openReturnFor,
  primarySignalLine,
  type MarketId,
} from "./thesis-view";

export interface PulseBar {
  symbol: string;
  value: number | null;
  regime: MarketRegime;
  traders: number | null;
}

export interface PulseData {
  total: number;
  trapCount: number;
  stealthCount: number;
  momentumCount: number;
  neutralCount: number;
  headline: string;
  headlineAccent: string;
  summary: string;
  crowdSetups: number;
  avgCrowdOpenReturn: number | null;
  smartRows: number;
  smartCrowdLong: number;
  bars: PulseBar[];
  generatedAt: string;
}

export function buildHomePulse(radar: RadarData): PulseData {
  const items = radar.items;
  const counts: Record<MarketRegime, number> = {
    EXIT_LIQUIDITY_TRAP: 0,
    STEALTH_ALPHA: 0,
    CROWDED_MOMENTUM: 0,
    NEUTRAL_DISCOVERY: 0,
  };
  for (const item of items) counts[item.regime.regime] += 1;

  const crowdRows = items.filter((i) => i.signals.crowdFade);
  let weightedSum = 0;
  let weightTotal = 0;
  for (const item of crowdRows) {
    const cf = item.signals.crowdFade!;
    if (typeof cf.openReturnPercent === "number" && Number.isFinite(cf.openReturnPercent)) {
      const w = Math.max(1, cf.traderCount);
      weightedSum += cf.openReturnPercent * w;
      weightTotal += w;
    }
  }
  const avgCrowdOpenReturn = weightTotal > 0 ? weightedSum / weightTotal : null;

  const smartItems = items.filter((i) => i.signals.smartMoney);
  const smartRows = smartItems.length;
  const smartCrowdLong = smartItems.filter((i) => i.signals.smartMoney!.crowd.direction === "long").length;

  const total = items.length;
  const trapCount = counts.EXIT_LIQUIDITY_TRAP;
  const stealthCount = counts.STEALTH_ALPHA;
  const momentumCount = counts.CROWDED_MOMENTUM;
  const neutralCount = counts.NEUTRAL_DISCOVERY;

  let headline = "The tape is mixed.";
  let headlineAccent = "mixed.";
  let summary = `${trapCount} of ${total} flagged setups are exit-liquidity traps; ${stealthCount} show early accumulation.`;
  if (total > 0 && trapCount / total >= 0.5) {
    headline = "The crowd is crowded.";
    headlineAccent = "crowded.";
    const health =
      avgCrowdOpenReturn != null
        ? `Crowded books are ${avgCrowdOpenReturn >= 0 ? "+" : ""}${avgCrowdOpenReturn.toFixed(1)}% open return on average`
        : "Crowded books dominate the tape";
    summary = `${trapCount} of ${total} flagged setups are exit-liquidity traps. ${health}${
      smartRows > 0
        ? `, and leaders lean the other way in ${smartCrowdLong} of ${smartRows} leader-vs-crowd reads.`
        : "."
    }`;
  } else if (stealthCount + momentumCount >= trapCount) {
    headline = "Leaders are diverging.";
    headlineAccent = "diverging.";
    summary = `${stealthCount + momentumCount} of ${total} flagged setups show early or building positioning while ${trapCount} remain crowded traps.`;
  }

  const sortedCrowd = [...items].sort((a, b) => {
    const at = a.signals.crowdFade?.traderCount ?? 0;
    const bt = b.signals.crowdFade?.traderCount ?? 0;
    if (bt !== at) return bt - at;
    return b.regime.strength - a.regime.strength;
  });
  const bars: PulseBar[] = sortedCrowd
    .map((item) => ({
      symbol: item.asset.symbol,
      value: openReturnFor(item.signals),
      regime: item.regime.regime,
      traders:
        item.signals.crowdFade?.traderCount ??
        item.signals.smartMoney?.crowd.eligibleCount ??
        item.signals.earlyOpportunity?.traderCount ??
        item.signals.trending?.traderCount ??
        null,
    }))
    .filter((b) => b.value !== null)
    .slice(0, 10);

  return {
    total,
    trapCount,
    stealthCount,
    momentumCount,
    neutralCount,
    headline,
    headlineAccent,
    summary,
    crowdSetups: crowdRows.length,
    avgCrowdOpenReturn,
    smartRows,
    smartCrowdLong,
    bars,
    generatedAt: radar.generatedAt,
  };
}

export interface CategoryBar {
  category: string;
  count: number;
  longs: number;
  shorts: number;
  totalBackers: number;
  share: number;
  topTitle: string;
}

export function buildCategoryBars(theses: ThesisSummary[]): CategoryBar[] {
  const groups = new Map<string, ThesisSummary[]>();
  for (const t of theses) {
    const key = t.category?.trim() || "Other";
    const list = groups.get(key) ?? [];
    list.push(t);
    groups.set(key, list);
  }
  const total = theses.length || 1;
  return Array.from(groups.entries())
    .map(([category, list]) => ({
      category,
      count: list.length,
      longs: list.filter((t) => t.side === "long").length,
      shorts: list.filter((t) => t.side === "short").length,
      totalBackers: list.reduce((sum, t) => sum + t.backerCount, 0),
      share: Math.round((list.length / total) * 100),
      topTitle: list[0]?.title ?? "",
    }))
    .sort((a, b) => b.count - a.count || a.category.localeCompare(b.category));
}

export function assetMapFromRadar(radar: RadarData): Map<number, AssetInfo> {
  return new Map(Object.values(radar.assetMap).map((a) => [a.id, a]));
}

export function radarItemMap(radar: RadarData): Map<number, RadarItem> {
  return new Map(radar.items.map((item) => [item.asset.id, item]));
}

export function fallbackAssetFor(id: number): AssetInfo {
  return { id, name: `Asset #${id}`, symbol: `#${id}`, slug: null };
}

export interface SlimSignalItem {
  regime: { regime: MarketRegime };
  signals: AssetSignals;
}

export interface FeedThesis {
  thesis: ThesisSummary;
  asset: AssetInfo;
  item: SlimSignalItem | null;
}

/** Compact thesis rows for client feeds (drops the verbose latestSupport array). */
export function buildFeedTheses(radar: RadarData): FeedThesis[] {
  const assets = assetMapFromRadar(radar);
  const items = radarItemMap(radar);
  const out: FeedThesis[] = [];
  for (const thesis of radar.theses) {
    if (typeof thesis.assetId !== "number") continue;
    const asset = assets.get(thesis.assetId) ?? fallbackAssetFor(thesis.assetId);
    const radarItem = items.get(thesis.assetId);
    const slimThesis: ThesisSummary = {
      id: thesis.id,
      assetId: thesis.assetId,
      kind: thesis.kind,
      side: thesis.side,
      title: thesis.title,
      statement: thesis.statement,
      category: thesis.category ?? null,
      horizon: thesis.horizon ?? null,
      mustBeTrue: thesis.mustBeTrue ?? null,
      wrongIf: thesis.wrongIf ?? null,
      status: thesis.status,
      importance: thesis.importance,
      backerCount: thesis.backerCount,
      firstVoicedAt: thesis.firstVoicedAt ?? null,
      lastSupportAt: thesis.lastSupportAt ?? null,
      end: thesis.end ?? null,
      debate: thesis.debate ?? null,
      supportCounts: thesis.supportCounts,
    };
    out.push({
      thesis: slimThesis,
      asset,
      item: radarItem ? { regime: { regime: radarItem.regime.regime }, signals: radarItem.signals } : null,
    });
  }
  return out;
}

export interface TrapLite {
  asset: AssetInfo;
  regime: MarketRegime;
  signalLine: string;
  openReturn: number | null;
  thesisId: number | null;
  thesisTitle: string | null;
  thesisSide: string | null;
  thesisCount: number;
}

export function buildTopTraps(radar: RadarData, limit = 6): TrapLite[] {
  const assets = assetMapFromRadar(radar);
  const thesesByAsset = new Map<number, ThesisSummary[]>();
  for (const t of radar.theses) {
    if (typeof t.assetId !== "number") continue;
    const list = thesesByAsset.get(t.assetId) ?? [];
    list.push(t);
    thesesByAsset.set(t.assetId, list);
  }
  return radar.items
    .filter((item) => item.regime.regime === "EXIT_LIQUIDITY_TRAP")
    .map((item) => {
      const list = thesesByAsset.get(item.asset.id) ?? [];
      const top = list[0] ?? null;
      return {
        asset: assets.get(item.asset.id) ?? item.asset,
        regime: item.regime.regime,
        signalLine: primarySignalLine(item) ?? item.regime.headline,
        openReturn: openReturnFor(item.signals),
        thesisId: top?.id ?? null,
        thesisTitle: top?.title ?? null,
        thesisSide: top?.side ?? null,
        thesisCount: list.length,
      };
    })
    .slice(0, limit);
}

export interface TerminalThesis {
  id: number;
  side: string;
  title: string;
  statement: string;
  category: string | null;
  horizon: string | null;
  wrongIf: string | null;
  mustBeTrue: string | null;
  backerCount: number;
  voices: number;
  importance: number;
  status: string;
  hasDebate: boolean;
}

export interface TerminalAsset {
  asset: AssetInfo;
  regime: RadarItem["regime"];
  signals: AssetSignals;
  thesisCount: number;
  topThesis: TerminalThesis | null;
}

export function buildTerminalAssets(radar: RadarData): TerminalAsset[] {
  const thesesByAsset = new Map<number, ThesisSummary[]>();
  for (const t of radar.theses) {
    if (typeof t.assetId !== "number") continue;
    const list = thesesByAsset.get(t.assetId) ?? [];
    list.push(t);
    thesesByAsset.set(t.assetId, list);
  }
  return radar.items.map((item) => {
    const list = (thesesByAsset.get(item.asset.id) ?? []).sort((a, b) => b.importance - a.importance);
    const top = list[0] ?? null;
    const topThesis: TerminalThesis | null = top
      ? {
          id: top.id,
          side: top.side,
          title: top.title,
          statement: top.statement,
          category: top.category ?? null,
          horizon: top.horizon ?? null,
          wrongIf: top.wrongIf ?? null,
          mustBeTrue: top.mustBeTrue ?? null,
          backerCount: top.backerCount,
          voices: top.supportCounts?.voices ?? 0,
          importance: top.importance,
          status: top.status,
          hasDebate: Boolean(top.debate),
        }
      : null;
    return {
      asset: item.asset,
      regime: item.regime,
      signals: item.signals,
      thesisCount: list.length,
      topThesis,
    };
  });
}

export interface SearchAsset {
  id: number;
  symbol: string;
  name: string;
  regime: MarketRegime;
  signalLine: string;
  openReturn: number | null;
  thesisId: number | null;
  thesisCount: number;
}

export function buildSearchAssets(radar: RadarData): SearchAsset[] {
  return radar.items.map((item) => ({
    id: item.asset.id,
    symbol: item.asset.symbol,
    name: item.asset.name,
    regime: item.regime.regime,
    signalLine: primarySignalLine(item) ?? item.regime.headline,
    openReturn: openReturnFor(item.signals),
    thesisId: item.topThesis?.id ?? null,
    thesisCount: item.thesisCount,
  }));
}

export interface MarketStat {
  id: MarketId;
  label: string;
  count: number;
  trapCount: number;
  thesisCount: number;
}

export function buildMarketStats(radar: RadarData): MarketStat[] {
  const counts = new Map<MarketId, { count: number; trapCount: number }>();
  for (const item of radar.items) {
    const id = assetMarket(item.asset);
    const cur = counts.get(id) ?? { count: 0, trapCount: 0 };
    cur.count += 1;
    if (item.regime.regime === "EXIT_LIQUIDITY_TRAP") cur.trapCount += 1;
    counts.set(id, cur);
  }
  const thesisCounts = new Map<MarketId, number>();
  const assets = assetMapFromRadar(radar);
  for (const t of radar.theses) {
    if (typeof t.assetId !== "number") continue;
    const id = assetMarket(assets.get(t.assetId));
    thesisCounts.set(id, (thesisCounts.get(id) ?? 0) + 1);
  }
  const order: MarketId[] = ["stocks", "crypto", "indices", "commodities", "other"];
  return order
    .map((id) => ({
      id,
      label: MARKET_LABEL[id],
      count: counts.get(id)?.count ?? 0,
      trapCount: counts.get(id)?.trapCount ?? 0,
      thesisCount: thesisCounts.get(id) ?? 0,
    }))
    .filter((m) => m.count > 0);
}
