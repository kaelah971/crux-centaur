// Pure v2 helpers for the live paper book, paper track record and Graveyard autopsy.
// No network, React or Next.js imports so every number is unit-testable and deterministic.

import type {
  BacktestReasonSummary,
  BacktestRow,
  BacktestSummary,
  OpenPositionRow,
  AssetPositionSummary,
  TrackRecordRow,
  TrackRecordSummary,
} from "./types";

export function isNum(n: unknown): n is number {
  return typeof n === "number" && Number.isFinite(n);
}

export function mean(values: number[]): number | null {
  const clean = values.filter(isNum);
  if (clean.length === 0) return null;
  return clean.reduce((a, b) => a + b, 0) / clean.length;
}

export function median(values: number[]): number | null {
  const clean = values.filter(isNum).sort((a, b) => a - b);
  if (clean.length === 0) return null;
  const mid = Math.floor(clean.length / 2);
  return clean.length % 2 === 1 ? clean[mid] : (clean[mid - 1] + clean[mid]) / 2;
}

function round2(n: number | null): number | null {
  return n === null ? null : Math.round(n * 100) / 100;
}

/** Directional % return from an entry price to a mark price. LONG: price up = +, SHORT: price down = +. */
export function directionalReturnPct(
  direction: "LONG" | "SHORT" | "long" | "short",
  entryPrice: number | null | undefined,
  markPrice: number | null | undefined,
): number | null {
  if (!isNum(entryPrice) || !isNum(markPrice) || entryPrice <= 0 || markPrice <= 0) return null;
  const raw = ((markPrice - entryPrice) / entryPrice) * 100;
  const dir = String(direction).toUpperCase() === "SHORT" ? "SHORT" : "LONG";
  return round2(dir === "SHORT" ? -raw : raw);
}

/** Aggregate a page of open position rows for one asset (counts are rows we actually received). */
export function summarizePositions(
  assetId: number,
  rows: OpenPositionRow[],
  truncated = false,
): AssetPositionSummary {
  const mine = rows.filter((r) => Number(r.assetId) === assetId);
  const longs = mine.filter((r) => r.direction === "long").length;
  const shorts = mine.filter((r) => r.direction === "short").length;
  const returns = mine
    .map((r) => r.currentReturnPercentage)
    .filter((n): n is number => isNum(n));
  const holders = new Set<number>();
  for (const r of mine) {
    if (isNum(r.traderId)) holders.add(r.traderId);
  }
  return {
    assetId,
    openLongCount: longs,
    openShortCount: shorts,
    totalOpen: mine.length,
    distinctHolders: holders.size,
    avgOpenReturnPct: round2(mean(returns)),
    medianOpenReturnPct: round2(median(returns)),
    rowsSampled: mine.length,
    truncated,
  };
}

/** Basic track-record summary from ticket rows (BTC comparison is filled in by the server). */
export function summarizeTrackRows(rows: TrackRecordRow[]): TrackRecordSummary {
  const open = rows.filter((r) => r.isOpen);
  const closed = rows.filter((r) => !r.isOpen);
  const openReturns = open
    .map((r) => r.returnPct)
    .filter((n): n is number => isNum(n));
  const closedReturns = closed
    .map((r) => r.exitReturnPct)
    .filter((n): n is number => isNum(n));
  const allReturns = [...openReturns, ...closedReturns];
  const winners = closedReturns.filter((n) => n > 0).length;
  const losers = closedReturns.filter((n) => n < 0).length;
  const armedTimes = rows
    .map((r) => r.armedAt)
    .filter((s) => typeof s === "string" && s.length > 0)
    .sort();
  return {
    total: rows.length,
    open: open.length,
    closed: closed.length,
    triggered: rows.filter((r) => r.status === "KILL_SWITCH_TRIGGERED").length,
    avgOpenReturnPct: round2(mean(openReturns)),
    avgReturnAllPct: round2(mean(allReturns)),
    closedWinRatePct:
      closedReturns.length > 0 ? round2((winners / closedReturns.length) * 100) : null,
    closedCount: closedReturns.length,
    winners,
    losers,
    pricedTickets: allReturns.length,
    firstArmedAt: armedTimes[0] ?? null,
    btcReturnSinceFirstArmPct: null,
    avgTicketReturnPct: round2(mean(allReturns)),
  };
}

const REASON_ORDER = ["invalidated", "played_out", "target_hit", "expired"];

function reasonRank(reason: string): number {
  const i = REASON_ORDER.indexOf(reason);
  return i === -1 ? REASON_ORDER.length : i;
}

/**
 * Aggregate the Graveyard autopsy.
 * `returnSinceEndPct` / `return1dAfterEndPct` are directional: negative means the asset kept moving
 * against the thesis direction after Centaur ended it (i.e., ending it was the right call).
 */
export function aggregateBacktest(rows: BacktestRow[]): BacktestSummary {
  const directional = rows.filter((r) => r.directional && (r.side === "long" || r.side === "short"));
  const since = directional
    .map((r) => r.returnSinceEndPct)
    .filter((n): n is number => isNum(n));
  const after1d = directional
    .map((r) => r.return1dAfterEndPct)
    .filter((n): n is number => isNum(n));

  const groups = new Map<string, BacktestRow[]>();
  for (const r of rows) {
    const key = r.endReason || "ended";
    const list = groups.get(key) ?? [];
    list.push(r);
    groups.set(key, list);
  }

  const byReason: BacktestReasonSummary[] = Array.from(groups.entries())
    .map(([reason, list]) => {
      const dir = list.filter((r) => r.directional && (r.side === "long" || r.side === "short"));
      const s = dir.map((r) => r.returnSinceEndPct).filter((n): n is number => isNum(n));
      const d1 = dir.map((r) => r.return1dAfterEndPct).filter((n): n is number => isNum(n));
      return {
        reason,
        count: list.length,
        nSinceEnd: s.length,
        avgSinceEndPct: round2(mean(s)),
        medianSinceEndPct: round2(median(s)),
        n1d: d1.length,
        avg1dPct: round2(mean(d1)),
        keptLosingPct: s.length > 0 ? round2((s.filter((n) => n < 0).length / s.length) * 100) : null,
      };
    })
    .sort((a, b) => reasonRank(a.reason) - reasonRank(b.reason) || b.count - a.count);

  const withWrongIf = rows.filter((r) => r.directional && r.hasWrongIf).length;
  const directionalCount = rows.filter((r) => r.directional).length;

  return {
    sample: rows.length,
    directionalSample: directionalCount,
    withWrongIfPct:
      directionalCount > 0 ? round2((withWrongIf / directionalCount) * 100) : null,
    byReason,
    nSinceEnd: since.length,
    avgSinceEndPct: round2(mean(since)),
    medianSinceEndPct: round2(median(since)),
    n1d: after1d.length,
    avg1dPct: round2(mean(after1d)),
    keptLosingPct: since.length > 0 ? round2((since.filter((n) => n < 0).length / since.length) * 100) : null,
  };
}

/** Directional return for a thesis side between two prices (side may be "long" | "short"). */
export function sideReturnPct(side: string, startPrice: number, endPrice: number): number | null {
  if (!isNum(startPrice) || !isNum(endPrice) || startPrice <= 0) return null;
  const raw = ((endPrice - startPrice) / startPrice) * 100;
  return round2(side === "short" ? -raw : raw);
}
