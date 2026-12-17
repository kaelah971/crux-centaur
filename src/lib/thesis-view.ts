// Client-safe thesis helpers shared by the Discover feed, onboarding, Home and search.
// Pure functions only: no network, no React, no server-only imports.

import type { AssetInfo, MarketRegime, ThesisSummary } from "./types";

export type TopicId = "ai" | "crypto" | "macro" | "valuation" | "flow" | "sector";

export interface TopicDef {
  id: TopicId;
  label: string;
  blurb: string;
}

export const TOPICS: TopicDef[] = [
  { id: "ai", label: "AI & compute", blurb: "Chips, memory, data-centre buildout and power." },
  { id: "crypto", label: "Crypto & liquidity", blurb: "Bitcoin, ether and on-chain positioning." },
  { id: "macro", label: "Macro & rates", blurb: "Rates, fiscal policy, gold and the dollar." },
  { id: "valuation", label: "Valuation & earnings", blurb: "Multiples, growth expectations and re-rating." },
  { id: "flow", label: "Flow & positioning", blurb: "Crowd crowding, leadership divergence and sentiment." },
  { id: "sector", label: "Sector themes", blurb: "Supply chains, power, industrials and themes." },
];

export const TOPIC_LABEL: Record<TopicId, string> = Object.fromEntries(
  TOPICS.map((t) => [t.id, t.label]),
) as Record<TopicId, string>;

const AI_PATTERN =
  /\b(ai|artificial intelligence|compute|gpu|gpus|data[- ]?cent(?:re|er)|hyperscaler|chip|chips|semiconductor|semis|memory|hbm|inference|nvidia|micron|hynix|nebius|coreweave|coherent|optical|power|bloom)\b/i;

export function topicForThesis(
  thesis: Pick<ThesisSummary, "category" | "title" | "statement">,
  asset?: Pick<AssetInfo, "symbol" | "name" | "assetClass" | "resolvedAssetClass"> | null,
): TopicId {
  const text = `${thesis.title} ${thesis.statement}`;
  const assetClass = (asset?.resolvedAssetClass ?? asset?.assetClass ?? "").toLowerCase();
  const category = (thesis.category ?? "").toLowerCase();
  if (assetClass === "crypto" || category === "crypto") return "crypto";
  if (category === "macro") return "macro";
  if (category === "valuation") return "valuation";
  if (category === "flow/positioning") return "flow";
  if (AI_PATTERN.test(text)) return "ai";
  if (category === "sentiment") return "flow";
  return "sector";
}

/* ----------------------------- market buckets ---------------------------- */

export type MarketId = "stocks" | "crypto" | "indices" | "commodities" | "other";

export interface MarketDef {
  id: MarketId;
  label: string;
  short: string;
  examples: string;
}

export const MARKETS: MarketDef[] = [
  { id: "stocks", label: "Stocks", short: "Stocks", examples: "NVDA, MU, NBIS" },
  { id: "crypto", label: "Crypto", short: "Crypto", examples: "BTC, ETH, HYPE" },
  { id: "indices", label: "ETFs & indices", short: "Indices", examples: "SP500, SMH, ARTY" },
  { id: "commodities", label: "Commodities", short: "Commodities", examples: "Gold, Copper" },
];

export const MARKET_LABEL: Record<MarketId, string> = {
  stocks: "Stocks",
  crypto: "Crypto",
  indices: "ETFs & indices",
  commodities: "Commodities",
  other: "Other",
};

export function assetMarket(
  asset?: Pick<AssetInfo, "symbol" | "name" | "assetClass" | "resolvedAssetClass"> | null,
): MarketId {
  const raw = (asset?.resolvedAssetClass ?? asset?.assetClass ?? "").toLowerCase();
  if (raw === "stocks" || raw === "equities") {
    // Centaur tags broad index proxies (SP500, SMH) as equities too. Keep ETFs/indices
    // in their own bucket by checking the name suffix, without inventing data.
    const name = (asset?.name ?? "").toLowerCase();
    if (/\b(etf|index|trust|s&p 500|futures)\b/.test(name) && !/\bcompany\b/.test(name)) {
      return "indices";
    }
    return "stocks";
  }
  if (raw === "crypto") return "crypto";
  if (raw === "indices") return "indices";
  if (raw === "commodities") return "commodities";
  return "other";
}

export function marketLabelFor(asset?: Pick<AssetInfo, "symbol" | "name" | "assetClass" | "resolvedAssetClass"> | null): string {
  return MARKET_LABEL[assetMarket(asset)];
}

/* --------------------------------- links --------------------------------- */

export function thesisHref(assetId: number | null | undefined, thesisId: number | null | undefined): string {
  const sp = new URLSearchParams();
  if (assetId != null) sp.set("asset", String(assetId));
  if (thesisId != null) sp.set("thesis", String(thesisId));
  const q = sp.toString();
  return q ? `/terminal?${q}` : "/terminal";
}

export function assetHref(assetId: number, thesisId?: number | null): string {
  const sp = new URLSearchParams({ asset: String(assetId) });
  if (thesisId != null) sp.set("thesis", String(thesisId));
  return `/terminal?${sp.toString()}`;
}

/* --------------------------------- time ---------------------------------- */

export function ageLabel(iso: string | null | undefined, nowIso: string): string {
  if (!iso) return "recently";
  const then = new Date(iso).getTime();
  const now = new Date(nowIso).getTime();
  if (!Number.isFinite(then) || !Number.isFinite(now)) return "recently";
  const diff = Math.max(0, now - then);
  const mins = Math.floor(diff / 60_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months}mo ago`;
  return `${Math.floor(months / 12)}y ago`;
}

/* -------------------------------- signals -------------------------------- */

export function openReturnFor(signals: {
  crowdFade?: { openReturnPercent: number | null } | null;
  earlyOpportunity?: { openReturnPercent: number | null } | null;
  specialistIdea?: { openReturnPercent: number | null } | null;
  trending?: { openReturnPercent: number | null } | null;
  smartMoney?: {
    smart?: { openReturnPercent: number | null } | null;
    crowd?: { openReturnPercent: number | null } | null;
  } | null;
}): number | null {
  const candidates = [
    signals.crowdFade?.openReturnPercent,
    signals.earlyOpportunity?.openReturnPercent,
    signals.specialistIdea?.openReturnPercent,
    signals.trending?.openReturnPercent,
    signals.smartMoney?.smart?.openReturnPercent,
    signals.smartMoney?.crowd?.openReturnPercent,
  ];
  for (const value of candidates) {
    if (typeof value === "number" && Number.isFinite(value)) return value;
  }
  return null;
}

export function primarySignalLine(item: {
  signals: {
    crowdFade?: { net: number; traderCount: number; direction: string; fadeDirection: string } | null;
    smartMoney?: {
      gap: number;
      smart: { direction: string; longs: number; shorts: number };
      crowd: { direction: string };
    } | null;
    earlyOpportunity?: { movementPercent: number | null; traderCount: number; direction: string } | null;
    specialistIdea?: { specialists: unknown[]; direction: string } | null;
    trending?: { delta: number; countBefore: number; traderCount: number; direction: string } | null;
  };
}): string | null {
  const { crowdFade: cf, smartMoney: sm, earlyOpportunity: eo, specialistIdea: si, trending: tr } =
    item.signals;
  if (cf) {
    return `Crowd ${cf.direction} · ${cf.traderCount} traders · net ${cf.net > 0 ? "+" : ""}${cf.net} · fade ${cf.fadeDirection}`;
  }
  if (sm) {
    return `Leaders ${sm.smart.direction} vs crowd ${sm.crowd.direction} · gap ${sm.gap.toFixed(2)} pts`;
  }
  if (eo) {
    const move = eo.movementPercent != null ? `${eo.movementPercent.toFixed(1)}% move` : "early positioning";
    return `${eo.traderCount} traders ${eo.direction} · ${move}`;
  }
  if (si) {
    return `${si.specialists.length} specialists ${si.direction}`;
  }
  if (tr) {
    return `Trending 7D · ${tr.countBefore}→${tr.traderCount} traders · Δ ${tr.delta > 0 ? "+" : ""}${tr.delta}`;
  }
  return null;
}

export function regimeShort(regime: MarketRegime): string {
  switch (regime) {
    case "EXIT_LIQUIDITY_TRAP":
      return "Crowded";
    case "STEALTH_ALPHA":
      return "Stealth";
    case "CROWDED_MOMENTUM":
      return "Momentum";
    default:
      return "Neutral";
  }
}
