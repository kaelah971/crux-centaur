// Trader replay — what if you followed every call from one or more tracked X accounts?
// Reads Centaur position history for the selected traders, prices exits from public daily
// closes (Hyperliquid for crypto, Yahoo Finance for listed assets), and runs the pure math in
// replay-math.ts. Nothing here invents a call, a price or a fill.

import "server-only";
import { centaurGet, describeCentaurError } from "./centaur";
import { fetchAssetsByIds } from "./hydrate";
import { getDailyCloseSeries, isCryptoAsset } from "./market";
import {
  DAY_MS,
  planFollowCall,
  simulateFollowPortfolio,
  type CloseBar,
  type FollowCallInput,
  type FollowCallPlan,
} from "./replay-math";
import type { AssetInfo, TraderReplayCall, TraderReplayData } from "./types";

export const REPLAY_START_CAPITAL = 1000;
export const REPLAY_HOLD_OPTIONS = [1, 7, 30] as const;
export const MAX_REPLAY_TRADERS = 4;

export class TraderReplayError extends Error {
  readonly status: number;
  readonly code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "TraderReplayError";
    this.status = status;
    this.code = code;
  }
}

interface DirectoryRow {
  id: number;
  name?: string | null;
  slug?: string | null;
  avatarUrl?: string | null;
  source?: {
    platform?: string | null;
    handle?: string | null;
    displayName?: string | null;
    profileUrl?: string | null;
    audienceCount?: number | null;
  } | null;
}

interface PositionsRow {
  id: number;
  traderId: number;
  assetId: number;
  direction: string;
  openAt: string;
  openPrice: number | null;
  openPriceStatus?: string | null;
}

interface ResolvedTrader {
  traderId: number;
  handle: string;
  name: string;
}

const cleanHandle = (raw: string): string =>
  raw.trim().replace(/^@+/, "").replace(/[^A-Za-z0-9_]/g, "").slice(0, 30);

async function resolveTrader(handle: string): Promise<ResolvedTrader> {
  const cleaned = cleanHandle(handle);
  if (!cleaned) {
    throw new TraderReplayError(400, "INVALID_TRADER", "Enter a tracked X handle.");
  }
  const res = await centaurGet<{ results?: DirectoryRow[] }>(
    "/traders",
    { search: cleaned, limit: 10 },
    { ttlMs: 300_000 },
  );
  const rows = res.data?.results ?? [];
  const exact = rows.filter(
    (row) => String(row.source?.handle ?? "").toLowerCase() === cleaned.toLowerCase(),
  );
  const match = exact.find((row) => (row.source?.platform ?? "").toUpperCase() === "X") ?? exact[0];
  if (!match) {
    throw new TraderReplayError(
      404,
      "TRADER_NOT_TRACKED",
      `@${cleaned} is not in Centaur's tracked directory, so there are no calls to replay.`,
    );
  }
  return {
    traderId: match.id,
    handle: match.source?.handle ?? cleaned,
    name: match.source?.displayName || match.name || match.source?.handle || cleaned,
  };
}

async function fetchTraderPositions(traderId: number): Promise<PositionsRow[]> {
  const res = await centaurGet<{ results?: PositionsRow[] }>(
    "/positions",
    { traderIds: String(traderId), limit: 200 },
    { ttlMs: 60_000 },
  );
  return (res.data?.results ?? []).filter(
    (p) =>
      p &&
      typeof p.id === "number" &&
      typeof p.assetId === "number" &&
      Number.isFinite(p.openPrice ?? NaN) &&
      (p.openPrice ?? 0) > 0 &&
      (p.direction === "long" || p.direction === "short") &&
      typeof p.openAt === "string" &&
      Number.isFinite(Date.parse(p.openAt)),
  );
}

interface CloseCacheEntry {
  expiresAt: number;
  bars: CloseBar[];
}
const closeGlobal = globalThis as unknown as { __cruxReplayCloses?: Map<string, CloseCacheEntry> };
const closeCache: Map<string, CloseCacheEntry> = (closeGlobal.__cruxReplayCloses ??= new Map());

/**
 * Daily closes timestamped at the bar close (UTC):
 * - Hyperliquid 1d candle timestamps mark the bar open, so add 24h.
 * - Yahoo daily bars mark the session open, so add 6.5h (regular US session).
 */
async function dailyClosesAtClose(asset: AssetInfo): Promise<CloseBar[]> {
  const key = `${asset.id}:${asset.symbol}:${asset.resolvedAssetClass ?? asset.assetClass ?? ""}`;
  const hit = closeCache.get(key);
  if (hit && hit.expiresAt > Date.now()) return hit.bars;
  const raw = await getDailyCloseSeries(asset, 120);
  const shift = isCryptoAsset(asset) ? DAY_MS : 6.5 * 3_600_000;
  const bars = raw
    .map((bar) => ({ t: bar.t + shift, c: bar.c }))
    .filter((bar) => Number.isFinite(bar.t) && Number.isFinite(bar.c) && bar.c > 0)
    .sort((a, b) => a.t - b.t);
  if (bars.length > 0) {
    closeCache.set(key, { expiresAt: Date.now() + 300_000, bars });
    if (closeCache.size > 160) {
      const oldest = closeCache.keys().next().value;
      if (oldest !== undefined && oldest !== key) closeCache.delete(oldest);
    }
  }
  return bars;
}

async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const out = new Array<R>(items.length);
  let cursor = 0;
  const workers = Array.from({ length: Math.min(Math.max(1, limit), items.length) }, async () => {
    while (cursor < items.length) {
      const index = cursor;
      cursor += 1;
      out[index] = await fn(items[index]);
    }
  });
  await Promise.all(workers);
  return out;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export interface TraderReplayInput {
  handles: string[];
  holdDays: number;
  stopLossPct: number;
  sizePct: number;
}

export function validateReplayInput(input: TraderReplayInput): { handles: string[]; holdDays: number; stopLossPct: number; sizePct: number } {
  const handles: string[] = [];
  const seen = new Set<string>();
  for (const raw of input.handles) {
    const cleaned = cleanHandle(raw);
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    handles.push(cleaned);
  }
  if (handles.length === 0) {
    throw new TraderReplayError(400, "TRADERS_REQUIRED", "Pick at least one tracked X account to replay.");
  }
  if (handles.length > MAX_REPLAY_TRADERS) {
    throw new TraderReplayError(400, "TOO_MANY_TRADERS", `Pick up to ${MAX_REPLAY_TRADERS} accounts.`);
  }
  if (!(REPLAY_HOLD_OPTIONS as readonly number[]).includes(input.holdDays)) {
    throw new TraderReplayError(400, "INVALID_HOLD", "hold must be 1, 7 or 30 days.");
  }
  if (!Number.isFinite(input.stopLossPct) || input.stopLossPct < 0 || input.stopLossPct > 50) {
    throw new TraderReplayError(400, "INVALID_STOP", "stop-loss must be between 0 (off) and 50 percent.");
  }
  if (!Number.isFinite(input.sizePct) || input.sizePct < 5 || input.sizePct > 100) {
    throw new TraderReplayError(400, "INVALID_SIZE", "size must be between 5 and 100 percent of starting capital.");
  }
  return {
    handles,
    holdDays: input.holdDays,
    stopLossPct: Math.round(input.stopLossPct * 10) / 10,
    sizePct: Math.round(input.sizePct),
  };
}

export async function buildTraderReplay(rawInput: TraderReplayInput): Promise<TraderReplayData> {
  const input = validateReplayInput(rawInput);
  const nowMs = Date.now();
  const generatedAt = new Date(nowMs).toISOString();

  let resolved: ResolvedTrader[];
  try {
    const rows = await Promise.all(input.handles.map(resolveTrader));
    const seen = new Set<number>();
    resolved = rows.filter((row) => {
      if (seen.has(row.traderId)) return false;
      seen.add(row.traderId);
      return true;
    });
  } catch (err) {
    if (err instanceof TraderReplayError) throw err;
    throw new TraderReplayError(502, "CENTAUR_ERROR", describeCentaurError(err));
  }

  let byTrader: PositionsRow[][];
  try {
    byTrader = await Promise.all(resolved.map((t) => fetchTraderPositions(t.traderId)));
  } catch (err) {
    throw new TraderReplayError(502, "CENTAUR_ERROR", describeCentaurError(err));
  }

  const traderById = new Map(resolved.map((t) => [t.traderId, t]));
  const seenPositions = new Set<number>();
  const positions: PositionsRow[] = [];
  for (const rows of byTrader) {
    for (const row of rows) {
      if (seenPositions.has(row.id)) continue;
      seenPositions.add(row.id);
      positions.push(row);
    }
  }

  const assetIds = Array.from(new Set(positions.map((p) => p.assetId)));
  const assets = await fetchAssetsByIds(assetIds);

  // Fetch daily closes once per unique asset (bounded concurrency).
  const closesByAsset = new Map<number, CloseBar[]>();
  await mapLimit(assetIds, 5, async (assetId) => {
    const asset = assets.get(assetId);
    if (!asset) return;
    try {
      const bars = await dailyClosesAtClose(asset);
      if (bars.length > 0) closesByAsset.set(assetId, bars);
    } catch {
      // Asset has no usable public daily series; calls on it are counted as unpriced.
    }
  });

  const plans: FollowCallPlan[] = [];
  let unpriced = 0;
  let provisionalEntries = 0;
  for (const position of positions) {
    const trader = traderById.get(position.traderId);
    const asset = assets.get(position.assetId);
    const closes = closesByAsset.get(position.assetId);
    if (!trader || !asset || !closes || typeof position.openPrice !== "number") {
      unpriced += 1;
      continue;
    }
    const callInput: FollowCallInput = {
      positionId: position.id,
      traderId: position.traderId,
      traderHandle: trader.handle,
      traderName: trader.name,
      assetId: position.assetId,
      symbol: asset.symbol,
      assetName: asset.name,
      direction: position.direction === "short" ? "short" : "long",
      openAtMs: Date.parse(position.openAt),
      openPrice: position.openPrice,
      openPriceStatus: position.openPriceStatus ?? null,
      closes,
    };
    const plan = planFollowCall(callInput, {
      holdDays: input.holdDays,
      stopLossPct: input.stopLossPct,
      nowMs,
    });
    if (plan.exitReason === "no_data") {
      unpriced += 1;
      continue;
    }
    if (position.openPriceStatus === "provisional") provisionalEntries += 1;
    plans.push(plan);
  }

  const btcAsset: AssetInfo = {
    id: 0,
    name: "Bitcoin",
    symbol: "BTC",
    slug: "btc",
    assetClass: "crypto",
    resolvedAssetClass: "crypto",
  };
  let btcCloses: CloseBar[] = [];
  try {
    btcCloses = await dailyClosesAtClose(btcAsset);
  } catch {
    btcCloses = [];
  }

  const sim = simulateFollowPortfolio(plans, {
    startCapital: REPLAY_START_CAPITAL,
    sizePct: input.sizePct,
    nowMs,
    btcCloses,
  });
  const sizeDollar = Math.round((REPLAY_START_CAPITAL * input.sizePct) / 100);

  const notes: string[] = [];
  if (unpriced > 0) {
    notes.push(
      `${unpriced} call${unpriced === 1 ? "" : "s"} skipped — the asset has no usable public daily price series in this window.`,
    );
  }
  if (provisionalEntries > 0) {
    notes.push(
      `${provisionalEntries} entry price${provisionalEntries === 1 ? "" : "s"} came from Centaur as provisional (market closed or feed delayed at the open).`,
    );
  }
  if (sim && sim.callsSkipped > 0) {
    notes.push(
      `${sim.callsSkipped} call${sim.callsSkipped === 1 ? "" : "s"} skipped because the $${sizeDollar} per-call cash was already deployed.`,
    );
  }
  if (!btcCloses.length) {
    notes.push("BTC benchmark was unavailable for this window.");
  }
  if (!sim) {
    notes.push(
      "No priced Centaur positions matched this basket in the last 90 days. Try another account or a shorter hold.",
    );
  }

  const calls: TraderReplayCall[] = sim
    ? sim.trades.map((trade) => ({
        positionId: trade.positionId,
        traderId: trade.traderId,
        traderHandle: trade.traderHandle,
        traderName: trade.traderName,
        assetId: trade.assetId,
        symbol: trade.symbol,
        assetName: trade.assetName,
        direction: trade.direction,
        openAt: new Date(trade.openAtMs).toISOString(),
        exitAt: trade.exitAtMs != null ? new Date(trade.exitAtMs).toISOString() : null,
        entryPrice: trade.entryPrice,
        exitPrice: trade.exitPrice,
        returnPct: round2(trade.returnPct),
        pnlDollar: round2(trade.pnlDollar),
        status: trade.status,
        openPriceStatus: trade.openPriceStatus,
      }))
    : [];

  return {
    params: {
      holdDays: input.holdDays,
      stopLossPct: input.stopLossPct,
      sizePct: input.sizePct,
      startCapital: REPLAY_START_CAPITAL,
      sizeDollar,
    },
    traders: resolved,
    summary: sim
      ? {
          endEquity: round2(sim.endEquity),
          totalReturnPct: round2(sim.totalReturnPct),
          btcReturnPct: sim.btcReturnPct != null ? round2(sim.btcReturnPct) : null,
          edgePct: sim.edgePct != null ? round2(sim.edgePct) : null,
          maxDrawdownPct: round2(sim.maxDrawdownPct),
          closedTrades: sim.closedTrades,
          wins: sim.wins,
          losses: sim.losses,
          winRatePct: sim.winRatePct != null ? round2(sim.winRatePct) : null,
          profitFactor: sim.profitFactor != null ? round2(sim.profitFactor) : null,
          grossWin: round2(sim.grossWin),
          grossLoss: round2(sim.grossLoss),
          avgClosedReturnPct: sim.avgClosedReturnPct != null ? round2(sim.avgClosedReturnPct) : null,
          callsTotal: sim.callsTotal,
          callsTaken: sim.callsTaken,
          callsSkipped: sim.callsSkipped,
          openCalls: sim.openCalls,
          stoppedCalls: sim.stoppedCalls,
          windowStart: sim.windowStart,
          windowEnd: sim.windowEnd,
        }
      : null,
    points: sim ? sim.points : [],
    calls,
    notes,
    generatedAt,
  };
}
