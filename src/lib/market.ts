// Live market prices and OHLC candles for real charts.
// - Listed assets / ETFs / commodities / indices: Yahoo Finance public chart API.
// - Crypto: Hyperliquid public candles + asset contexts (24/7).
// No synthetic series, no random walks: if a provider fails or a symbol is not
// listed, callers get an error and the UI shows "Chart unavailable".

import "server-only";
import { topicForThesis, TOPICS, type TopicId } from "./thesis-view";
import type { AssetInfo, RadarData, ThesisSummary } from "./types";
import type {
  ChartCandle,
  ChartResponse,
  ChartTf,
  MarketOverview,
  MarketQuote,
  MoverQuote,
  ThemeMove,
} from "./market-types";

export class MarketDataError extends Error {
  readonly code: string;
  constructor(message: string, code = "MARKET_DATA_UNAVAILABLE") {
    super(message);
    this.name = "MarketDataError";
    this.code = code;
  }
}

const YAHOO_ALIAS: Record<string, string> = {
  SP500: "^GSPC",
  SPX: "^GSPC",
  XAU: "GC=F",
  XAG: "SI=F",
  COPPER: "HG=F",
  BRENTOIL: "BZ=F",
  WTI: "CL=F",
  NATGAS: "NG=F",
};

// Private / foreign listings without a reliable public Yahoo symbol.
const YAHOO_SKIP = new Set(["SPCX", "CBRS", "ANT", "SHAZ", "SKHX", "SMSN"]);

const YAHOO_HEADERS = {
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
  Accept: "application/json",
};

export function isCryptoAsset(asset: Pick<AssetInfo, "resolvedAssetClass" | "assetClass">): boolean {
  return (asset.resolvedAssetClass ?? asset.assetClass ?? "").toLowerCase() === "crypto";
}

export function yahooSymbolFor(asset: Pick<AssetInfo, "symbol">): string | null {
  const raw = asset.symbol.trim().toUpperCase();
  if (!raw || YAHOO_SKIP.has(raw)) return null;
  const mapped = YAHOO_ALIAS[raw] ?? raw;
  // Yahoo tickers: letters, digits, . ^ = - (and crypto pairs like BTC-USD)
  if (!/^[A-Z0-9.^=-]{1,20}$/.test(mapped)) return null;
  return mapped;
}

/* --------------------------------- cache --------------------------------- */

interface CacheEntry<T> {
  expiresAt: number;
  value: T;
}
const g = globalThis as unknown as { __cruxMarketCache?: Map<string, CacheEntry<unknown>> };
const cache: Map<string, CacheEntry<unknown>> = (g.__cruxMarketCache ??= new Map());

async function cached<T>(key: string, ttlMs: number, fn: () => Promise<T>): Promise<T> {
  const hit = cache.get(key);
  if (hit && hit.expiresAt > Date.now()) return hit.value as T;
  const value = await fn();
  cache.set(key, { expiresAt: Date.now() + ttlMs, value });
  if (cache.size > 160) {
    const oldest = cache.keys().next().value;
    if (oldest !== undefined) cache.delete(oldest);
  }
  return value;
}

function num(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const n = Number(value);
    if (Number.isFinite(n)) return n;
  }
  return null;
}

/* ------------------------------ Hyperliquid ------------------------------ */

interface HlCtx {
  markPx?: string;
  midPx?: string;
  oraclePx?: string;
  prevDayPx?: string;
  dayNtlVlm?: string;
  funding?: string;
  openInterest?: string;
}
interface HlCandle {
  t: number;
  o: string;
  h: string;
  l: string;
  c: string;
  v: string;
}

async function hlPost<T>(body: Record<string, unknown>): Promise<T> {
  let res: Response;
  try {
    res = await fetch("https://api.hyperliquid.xyz/info", {
      method: "POST",
      headers: { "content-type": "application/json", Accept: "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(12_000),
    });
  } catch {
    throw new MarketDataError("Hyperliquid is unreachable.");
  }
  if (!res.ok) throw new MarketDataError(`Hyperliquid returned HTTP ${res.status}.`);
  return (await res.json()) as T;
}

interface HlContext {
  price: number;
  prevDayPx: number | null;
  changePct: number;
  volumeUsd: number | null;
  funding: number | null;
}

async function fetchHyperliquidContexts(): Promise<Map<string, HlContext>> {
  return cached("hl:ctx", 25_000, async () => {
    const data = await hlPost<[{ universe?: { name: string }[] }, HlCtx[]]>(
      { type: "metaAndAssetCtxs" },
    );
    const universe = Array.isArray(data?.[0]?.universe) ? data[0].universe : [];
    const ctxs = Array.isArray(data?.[1]) ? data[1] : [];
    const map = new Map<string, HlContext>();
    universe.forEach((u, i) => {
      const ctx = ctxs[i];
      if (!u?.name || !ctx) return;
      const price = num(ctx.markPx) ?? num(ctx.midPx) ?? num(ctx.oraclePx);
      if (price == null || price <= 0) return;
      const prev = num(ctx.prevDayPx);
      const changePct = prev && prev > 0 ? ((price - prev) / prev) * 100 : 0;
      map.set(u.name.toUpperCase(), {
        price,
        prevDayPx: prev,
        changePct,
        volumeUsd: num(ctx.dayNtlVlm),
        funding: num(ctx.funding),
      });
    });
    return map;
  });
}

async function fetchHyperliquidCandles(
  coin: string,
  interval: string,
  hours: number,
): Promise<ChartCandle[]> {
  const now = Date.now();
  const key = `hl:candles:${coin}:${interval}:${hours}`;
  return cached(key, 28_000, async () => {
    const data = await hlPost<HlCandle[]>({
      type: "candleSnapshot",
      req: {
        coin: coin.toUpperCase(),
        interval,
        startTime: now - hours * 3_600_000,
        endTime: now,
      },
    });
    if (!Array.isArray(data)) throw new MarketDataError(`No Hyperliquid candles for ${coin}.`);
    const out: ChartCandle[] = [];
    for (const k of data) {
      const o = num(k.o), h = num(k.h), l = num(k.l), c = num(k.c);
      if (o == null || h == null || l == null || c == null || !num(k.t)) continue;
      out.push({ t: Number(k.t), o, h, l, c, v: num(k.v) ?? 0 });
    }
    if (out.length === 0) throw new MarketDataError(`No Hyperliquid candles for ${coin}.`);
    out.sort((a, b) => a.t - b.t);
    return out;
  });
}

/* -------------------------------- Yahoo ---------------------------------- */

interface YahooSparkResult {
  symbol?: string;
  response?: {
    meta?: { regularMarketPrice?: number; chartPreviousClose?: number };
    timestamp?: number[];
    indicators?: { quote?: { close?: (number | null)[] }[] };
  }[];
}

async function fetchYahooSparkChunk(symbols: string[]): Promise<Map<string, { price: number; changePct: number; spark: number[] }>> {
  const url = `https://query1.finance.yahoo.com/v7/finance/spark?symbols=${encodeURIComponent(
    symbols.join(","),
  )}&range=1mo&interval=1d`;
  let res: Response;
  try {
    res = await fetch(url, {
      headers: YAHOO_HEADERS,
      signal: AbortSignal.timeout(12_000),
      next: { revalidate: 30 },
    });
  } catch {
    throw new MarketDataError("Yahoo Finance is unreachable.");
  }
  if (!res.ok) {
    // One bad symbol can fail a chunk; fall back to singles.
    if (symbols.length > 1) {
      const singles = await Promise.allSettled(symbols.map((s) => fetchYahooSparkChunk([s])));
      const merged = new Map<string, { price: number; changePct: number; spark: number[] }>();
      for (const s of singles) if (s.status === "fulfilled") for (const [k, v] of s.value) merged.set(k, v);
      return merged;
    }
    throw new MarketDataError("Yahoo Finance quote request failed.");
  }
  const json = (await res.json()) as { spark?: { result?: YahooSparkResult[] } };
  const result = new Map<string, { price: number; changePct: number; spark: number[] }>();
  for (const row of json.spark?.result ?? []) {
    const r = row.response?.[0];
    const meta = r?.meta;
    if (!row.symbol || !r || !meta) continue;
    const raw = r.indicators?.quote?.[0]?.close ?? [];
    const closes = raw.filter((n): n is number => typeof n === "number" && Number.isFinite(n) && n > 0);
    const metaPrice = num(meta.regularMarketPrice);
    const price = metaPrice ?? closes[closes.length - 1];
    if (price == null || price <= 0) continue;
    let changePct = 0;
    if (closes.length >= 2) {
      const prev = closes[closes.length - 2];
      if (prev > 0) changePct = ((closes[closes.length - 1] - prev) / prev) * 100;
    } else if (closes.length === 1 && num(meta.chartPreviousClose)) {
      const prev = num(meta.chartPreviousClose)!;
      if (prev > 0) changePct = ((closes[0] - prev) / prev) * 100;
    }
    result.set(row.symbol.toUpperCase(), {
      price,
      changePct,
      spark: closes.slice(-22),
    });
  }
  return result;
}

async function fetchYahooSpark(symbols: string[]) {
  return cached(`yahoo:spark:${[...symbols].sort().join(",")}`, 28_000, async () => {
    const unique = Array.from(new Set(symbols));
    const chunks: string[][] = [];
    for (let i = 0; i < unique.length; i += 10) chunks.push(unique.slice(i, i + 10));
    const settled = await Promise.allSettled(chunks.map((c) => fetchYahooSparkChunk(c)));
    const merged = new Map<string, { price: number; changePct: number; spark: number[] }>();
    for (const s of settled) if (s.status === "fulfilled") for (const [k, v] of s.value) merged.set(k, v);
    if (merged.size === 0 && settled.every((s) => s.status === "rejected")) {
      throw new MarketDataError("Yahoo Finance quotes are unavailable.");
    }
    return merged;
  });
}

async function fetchYahooChart(ySym: string, range: string, interval: string): Promise<ChartCandle[]> {
  const key = `yahoo:chart:${ySym}:${range}:${interval}`;
  return cached(key, 28_000, async () => {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
      ySym,
    )}?range=${range}&interval=${interval}&includePrePost=false`;
    let res: Response;
    try {
      res = await fetch(url, { headers: YAHOO_HEADERS, signal: AbortSignal.timeout(12_000) });
    } catch {
      throw new MarketDataError("Yahoo Finance is unreachable.");
    }
    if (!res.ok) throw new MarketDataError(`No Yahoo Finance chart for ${ySym}.`, "CHART_UNAVAILABLE");
    const json = (await res.json()) as {
      chart?: {
        result?: {
          timestamp?: number[];
          indicators?: {
            quote?: { open?: (number | null)[]; high?: (number | null)[]; low?: (number | null)[]; close?: (number | null)[]; volume?: (number | null)[] }[];
          };
        }[];
        error?: { description?: string } | null;
      };
    };
    const r = json.chart?.result?.[0];
    if (!r) throw new MarketDataError(json.chart?.error?.description ?? `No chart for ${ySym}.`);
    const ts = r.timestamp ?? [];
    const q = r.indicators?.quote?.[0] ?? {};
    const out: ChartCandle[] = [];
    for (let i = 0; i < ts.length; i++) {
      const o = q.open?.[i], h = q.high?.[i], l = q.low?.[i], c = q.close?.[i];
      if (o == null || h == null || l == null || c == null) continue;
      if (![o, h, l, c].every((n) => typeof n === "number" && Number.isFinite(n))) continue;
      out.push({ t: ts[i] * 1000, o, h, l, c, v: q.volume?.[i] ?? 0 });
    }
    if (out.length === 0) throw new MarketDataError(`No price history for ${ySym}.`, "CHART_UNAVAILABLE");
    return out;
  });
}

/* ------------------------------ overview -------------------------------- */

export async function getMarketOverview(radar: RadarData): Promise<MarketOverview> {
  const assets = Object.values(radar.assetMap);
  const quotes: Record<string, MarketQuote> = {};

  // Crypto via Hyperliquid
  const cryptos = assets.filter(isCryptoAsset);
  if (cryptos.length > 0) {
    try {
      const ctxs = await fetchHyperliquidContexts();
      for (const asset of cryptos) {
        const ctx = ctxs.get(asset.symbol.toUpperCase());
        if (!ctx) continue;
        quotes[String(asset.id)] = {
          assetId: asset.id,
          symbol: asset.symbol,
          price: ctx.price,
          changePct: ctx.changePct,
          spark: [],
          source: "hyperliquid",
        };
      }
    } catch {
      // Crypto quotes unavailable; listed quotes below still load.
    }
  }

  // Listed assets via Yahoo
  const listed = assets
    .filter((a) => !isCryptoAsset(a))
    .map((a) => ({ asset: a, ySym: yahooSymbolFor(a) }))
    .filter((x): x is { asset: AssetInfo; ySym: string } => Boolean(x.ySym));
  if (listed.length > 0) {
    try {
      const spark = await fetchYahooSpark(listed.map((x) => x.ySym));
      for (const { asset, ySym } of listed) {
        const q = spark.get(ySym.toUpperCase());
        if (!q) continue;
        quotes[String(asset.id)] = {
          assetId: asset.id,
          symbol: asset.symbol,
          price: q.price,
          changePct: q.changePct,
          spark: q.spark,
          source: "yahoo",
        };
      }
    } catch {
      // Quotes unavailable for listed assets; UI reports chart unavailable.
    }
  }

  const quoteList = Object.values(quotes);
  const sorted = [...quoteList].sort((a, b) => b.changePct - a.changePct);
  const byId = new Map(assets.map((a) => [a.id, a]));
  const toMover = (q: MarketQuote): MoverQuote => ({
    assetId: q.assetId,
    symbol: q.symbol,
    name: byId.get(q.assetId)?.name ?? q.symbol,
    price: q.price,
    changePct: q.changePct,
  });
  const gainers = sorted.filter((q) => q.changePct > 0).slice(0, 5).map(toMover);
  const losers = [...sorted].reverse().filter((q) => q.changePct < 0).slice(0, 5).map(toMover);

  // Themes · 24h equal-weight move across live-thesis assets with a quote.
  const thesesByAsset = new Map<number, ThesisSummary[]>();
  for (const t of radar.theses) {
    if (typeof t.assetId !== "number") continue;
    const list = thesesByAsset.get(t.assetId) ?? [];
    list.push(t);
    thesesByAsset.set(t.assetId, list);
  }
  const themeBuckets = new Map<TopicId, MarketQuote[]>();
  for (const [assetId, list] of thesesByAsset) {
    const asset = byId.get(assetId);
    const q = quotes[String(assetId)];
    if (!asset || !q || list.length === 0) continue;
    const topic = topicForThesis(list[0], asset);
    const bucket = themeBuckets.get(topic) ?? [];
    bucket.push(q);
    themeBuckets.set(topic, bucket);
  }
  const themes: ThemeMove[] = TOPICS.map((t) => {
    const bucket = themeBuckets.get(t.id) ?? [];
    if (bucket.length === 0) {
      return { id: t.id, label: t.label, changePct: null, count: 0, bars: [] };
    }
    const changes = bucket.map((q) => q.changePct);
    const avg = changes.reduce((a, b) => a + b, 0) / changes.length;
    return {
      id: t.id,
      label: t.label,
      changePct: avg,
      count: bucket.length,
      bars: changes,
    };
  }).sort((a, b) => (b.changePct ?? -999) - (a.changePct ?? -999));

  const advancers = quoteList.filter((q) => q.changePct > 0).length;
  const decliners = quoteList.filter((q) => q.changePct < 0).length;
  const avgChangePct =
    quoteList.length > 0
      ? quoteList.reduce((sum, q) => sum + q.changePct, 0) / quoteList.length
      : null;
  const label: "bullish" | "bearish" | "mixed" =
    avgChangePct == null ? "mixed" : avgChangePct > 0.25 ? "bullish" : avgChangePct < -0.25 ? "bearish" : "mixed";
  const headline =
    label === "bullish"
      ? "The market is bullish."
      : label === "bearish"
        ? "The market is bearish."
        : "The market is mixed.";

  return {
    quotes,
    gainers,
    losers,
    themes,
    breadth: {
      advancers,
      decliners,
      total: quoteList.length,
      avgChangePct,
      label,
      headline,
    },
    generatedAt: new Date().toISOString(),
  };
}

/* -------------------------------- chart ---------------------------------- */

const TF_CONFIG: Record<ChartTf, { yRange: string; yInterval: string; hlInterval: string; hlHours: number }> = {
  "1D": { yRange: "1d", yInterval: "15m", hlInterval: "15m", hlHours: 24 },
  "1W": { yRange: "5d", yInterval: "30m", hlInterval: "1h", hlHours: 24 * 7 },
  "1M": { yRange: "1mo", yInterval: "1d", hlInterval: "1d", hlHours: 24 * 31 },
  "1Y": { yRange: "1y", yInterval: "1wk", hlInterval: "1d", hlHours: 24 * 366 },
};

export function parseChartTf(raw: string | null | undefined): ChartTf {
  return raw === "1D" || raw === "1W" || raw === "1M" || raw === "1Y" ? raw : "1M";
}

export interface ArmCloseLookup {
  price: number;
  at: number;
  source: string;
}

/**
 * Last completed 1-hour close at or before a past timestamp — used only to backfill an
 * arm-time paper reference for legacy tickets that were armed before a lock price was stored.
 * Never looks forward: the candle must have closed before `tsMs`.
 */
export async function getCloseAtTime(
  asset: Pick<AssetInfo, "symbol" | "assetClass" | "resolvedAssetClass">,
  tsMs: number,
): Promise<ArmCloseLookup | null> {
  if (!Number.isFinite(tsMs) || tsMs > Date.now()) return null;
  const ageHours = Math.max(24, Math.ceil((Date.now() - tsMs) / 3_600_000) + 24);
  const HOUR = 3_600_000;
  try {
    if (isCryptoAsset(asset)) {
      const candles = await fetchHyperliquidCandles(
        asset.symbol.toUpperCase(),
        "1h",
        Math.min(ageHours, 24 * 60),
      );
      let pick: (typeof candles)[number] | null = null;
      for (const c of candles) {
        if (c.t + HOUR <= tsMs) pick = c;
        else break;
      }
      if (pick && pick.c > 0) {
        return { price: pick.c, at: pick.t, source: "Hyperliquid 1h close before entry" };
      }
      return null;
    }
    const ySym = yahooSymbolFor(asset as Pick<AssetInfo, "symbol">);
    if (!ySym) return null;
    const range = ageHours <= 24 * 8 ? "5d" : "1mo";
    let candles;
    try {
      candles = await fetchYahooChart(ySym, range, "60m");
    } catch {
      return null;
    }
    let pick: (typeof candles)[number] | null = null;
    for (const c of candles) {
      if (c.t + HOUR <= tsMs) pick = c;
      else break;
    }
    if (pick && pick.c > 0) {
      return { price: pick.c, at: pick.t, source: "Yahoo 1h close before entry" };
    }
    return null;
  } catch {
    return null;
  }
}

/** BTC directional return since a timestamp (Hyperliquid 1h candles, daily fallback) for the paper benchmark. */
export async function getBtcReturnSince(sinceMs: number): Promise<number | null> {
  if (!Number.isFinite(sinceMs)) return null;
  const now = Date.now();
  if (sinceMs >= now) return 0;
  const hours = Math.ceil((now - sinceMs) / 3_600_000) + 24;
  try {
    const candles = await fetchHyperliquidCandles("BTC", "1h", Math.min(hours, 24 * 60));
    const start = candles.find((c) => c.t >= sinceMs) ?? candles[0];
    const last = candles[candles.length - 1];
    if (!start || !last || start.c <= 0) return null;
    return Math.round(((last.c - start.c) / start.c) * 10000) / 100;
  } catch {
    return null;
  }
}

/* ------------------------- v2 live price helpers ------------------------- */

export interface LiveQuote {
  price: number;
  changePct: number | null;
  source: "Hyperliquid" | "Yahoo Finance";
}

/** Best-effort live mark for one asset: Hyperliquid (crypto) or Yahoo Finance (listed / ETF / commodity). */
export async function getLiveQuoteForAsset(asset: AssetInfo): Promise<LiveQuote | null> {
  if (isCryptoAsset(asset)) {
    try {
      const ctxs = await fetchHyperliquidContexts();
      const ctx = ctxs.get(asset.symbol.toUpperCase());
      if (ctx && ctx.price > 0) {
        return { price: ctx.price, changePct: ctx.changePct, source: "Hyperliquid" };
      }
    } catch {
      // fall through to Yahoo for BTC/ETH
    }
    if (asset.symbol.toUpperCase() === "BTC" || asset.symbol.toUpperCase() === "ETH") {
      const pair = `${asset.symbol.toUpperCase()}-USD`;
      try {
        const spark = await fetchYahooSpark([pair]);
        const q = spark.get(pair);
        if (q && q.price > 0) return { price: q.price, changePct: q.changePct, source: "Yahoo Finance" };
      } catch {
        return null;
      }
    }
    return null;
  }
  const ySym = yahooSymbolFor(asset);
  if (!ySym) return null;
  try {
    const spark = await fetchYahooSpark([ySym]);
    const q = spark.get(ySym.toUpperCase());
    if (q && q.price > 0) return { price: q.price, changePct: q.changePct, source: "Yahoo Finance" };
  } catch {
    return null;
  }
  return null;
}

/**
 * Daily closes for an asset (most recent last) used by the Graveyard autopsy and BTC benchmark.
 * Crypto: Hyperliquid daily candles. Listed assets: Yahoo Finance 3-month daily chart.
 */
export async function getDailyCloseSeries(
  asset: Pick<AssetInfo, "symbol" | "assetClass" | "resolvedAssetClass">,
  days = 70,
): Promise<{ t: number; c: number }[]> {
  if (isCryptoAsset(asset)) {
    const candles = await fetchHyperliquidCandles(asset.symbol.toUpperCase(), "1d", 24 * Math.max(days, 10));
    return candles.map((c) => ({ t: c.t, c: c.c })).filter((c) => c.c > 0);
  }
  const ySym = yahooSymbolFor(asset as Pick<AssetInfo, "symbol">);
  if (!ySym) throw new MarketDataError(`No price history for ${asset.symbol}.`, "CHART_UNAVAILABLE");
  const range = days <= 8 ? "5d" : days <= 35 ? "1mo" : days <= 100 ? "3mo" : "6mo";
  const candles = await fetchYahooChart(ySym, range, "1d");
  return candles.map((c) => ({ t: c.t, c: c.c })).filter((c) => c.c > 0);
}

export async function getMarketChart(asset: AssetInfo, tf: ChartTf): Promise<ChartResponse> {
  const cfg = TF_CONFIG[tf];
  if (isCryptoAsset(asset)) {
    const coin = asset.symbol.toUpperCase();
    let candles: ChartCandle[];
    try {
      candles = await fetchHyperliquidCandles(coin, cfg.hlInterval, cfg.hlHours);
    } catch (err) {
      // BTC/ETH also quote on Yahoo; use it as a fallback.
      if (coin === "BTC" || coin === "ETH") {
        candles = await fetchYahooChart(`${coin}-USD`, cfg.yRange, cfg.yInterval);
      } else {
        throw err;
      }
    }
    let changePct: number | null = null;
    try {
      const ctx = (await fetchHyperliquidContexts()).get(coin);
      changePct = ctx?.changePct ?? null;
    } catch {
      changePct = null;
    }
    if (changePct == null && candles.length > 1) {
      // derive 24h change from candles where possible
      const last = candles[candles.length - 1];
      const target = last.t - 24 * 3_600_000;
      const ref = candles.find((c) => c.t >= target) ?? candles[0];
      if (ref && ref.c > 0) changePct = ((last.c - ref.c) / ref.c) * 100;
    }
    const last = candles[candles.length - 1];
    return {
      assetId: asset.id,
      symbol: asset.symbol,
      name: asset.name,
      tf,
      source: "Hyperliquid",
      price: last.c,
      changePct,
      high: Math.max(...candles.map((c) => c.h)),
      low: Math.min(...candles.map((c) => c.l)),
      candles,
      generatedAt: new Date().toISOString(),
    };
  }

  const ySym = yahooSymbolFor(asset);
  if (!ySym) throw new MarketDataError(`Live chart is not available for ${asset.symbol} yet.`, "CHART_UNAVAILABLE");
  const [candles, spark] = await Promise.all([
    fetchYahooChart(ySym, cfg.yRange, cfg.yInterval),
    fetchYahooSpark([ySym]).catch(() => new Map()),
  ]);
  const quote = spark.get(ySym.toUpperCase());
  const last = candles[candles.length - 1];
  return {
    assetId: asset.id,
    symbol: asset.symbol,
    name: asset.name,
    tf,
    source: "Yahoo Finance",
    price: quote?.price ?? last.c,
    changePct: quote?.changePct ?? null,
    high: Math.max(...candles.map((c) => c.h)),
    low: Math.min(...candles.map((c) => c.l)),
    candles,
    generatedAt: new Date().toISOString(),
  };
}
