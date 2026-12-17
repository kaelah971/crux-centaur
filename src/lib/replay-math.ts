// Pure replay math for "what if you followed every call?" — no network or React imports.
// One tracked trader position becomes one paper call: entry at Centaur's recorded open price,
// exit at the first daily close on or after the hold period, or at the stop price if a daily
// close breaches it. Prices are supplied by the caller (daily closes timestamped at close time).

export const DAY_MS = 86_400_000;

export type ReplayDirection = "long" | "short";
export type FollowExitReason = "hold" | "stop" | "open" | "no_data";

export interface CloseBar {
  /** Close timestamp in milliseconds (UTC). */
  t: number;
  c: number;
}

export interface FollowCallInput {
  positionId: number;
  traderId: number;
  traderHandle: string;
  traderName: string;
  assetId: number;
  symbol: string;
  assetName: string;
  direction: ReplayDirection;
  openAtMs: number;
  openPrice: number;
  openPriceStatus: string | null;
  /** Daily closes for the asset, timestamped at the bar close. */
  closes: CloseBar[];
}

export interface FollowCallPlan extends FollowCallInput {
  openDayKey: string;
  exitDayKey: string | null;
  exitAtMs: number | null;
  exitPrice: number | null;
  exitReason: FollowExitReason;
  returnPct: number | null;
}

export interface ReplayTradeResult {
  positionId: number;
  traderId: number;
  traderHandle: string;
  traderName: string;
  assetId: number;
  symbol: string;
  assetName: string;
  direction: ReplayDirection;
  openAtMs: number;
  exitAtMs: number | null;
  entryPrice: number;
  exitPrice: number;
  returnPct: number;
  pnlDollar: number;
  status: "hold" | "stop" | "open";
  openPriceStatus: string | null;
}

export interface ReplayPoint {
  date: string;
  equity: number;
  btc: number | null;
}

export interface ReplayPortfolioResult {
  points: ReplayPoint[];
  endEquity: number;
  totalReturnPct: number;
  btcReturnPct: number | null;
  edgePct: number | null;
  maxDrawdownPct: number;
  closedTrades: number;
  wins: number;
  losses: number;
  winRatePct: number | null;
  profitFactor: number | null;
  grossWin: number;
  grossLoss: number;
  avgClosedReturnPct: number | null;
  callsTotal: number;
  callsTaken: number;
  callsSkipped: number;
  openCalls: number;
  stoppedCalls: number;
  windowStart: string | null;
  windowEnd: string;
  trades: ReplayTradeResult[];
}

export function utcDayKey(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

export function utcDayStartMs(ms: number): number {
  const d = new Date(ms);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
}

export function directionalReturnPct(
  direction: ReplayDirection,
  entryPrice: number,
  exitPrice: number,
): number {
  if (!(entryPrice > 0) || !Number.isFinite(exitPrice)) return 0;
  const raw = exitPrice / entryPrice - 1;
  return (direction === "short" ? -raw : raw) * 100;
}

function cleanCloses(closes: CloseBar[]): CloseBar[] {
  return closes
    .filter((c) => Number.isFinite(c.t) && Number.isFinite(c.c) && c.c > 0)
    .sort((a, b) => a.t - b.t);
}

/**
 * Plan one call: stop-loss on daily closes up to expiry, else exit at the first daily close
 * on or after the hold period. Calls whose hold period has not elapsed are marked to the latest
 * close (or flat at entry when no close has printed yet).
 */
export function planFollowCall(
  input: FollowCallInput,
  opts: { holdDays: number; stopLossPct: number; nowMs: number },
): FollowCallPlan {
  const base: FollowCallPlan = {
    ...input,
    openDayKey: utcDayKey(input.openAtMs),
    exitDayKey: null,
    exitAtMs: null,
    exitPrice: null,
    exitReason: "no_data",
    returnPct: null,
  };
  if (!Number.isFinite(input.openPrice) || input.openPrice <= 0) return base;

  const closes = cleanCloses(input.closes);
  const future = closes.filter((bar) => bar.t > input.openAtMs && bar.t <= opts.nowMs);
  const holdDays = Math.max(1, Math.round(opts.holdDays));
  const expiryMs = input.openAtMs + holdDays * DAY_MS;
  const stopLossPct = Number.isFinite(opts.stopLossPct) && opts.stopLossPct > 0 ? opts.stopLossPct : 0;
  const stopPrice =
    stopLossPct > 0
      ? input.direction === "long"
        ? input.openPrice * (1 - stopLossPct / 100)
        : input.openPrice * (1 + stopLossPct / 100)
      : null;

  if (stopPrice != null) {
    for (const bar of future) {
      if (bar.t > expiryMs) break;
      const hit = input.direction === "long" ? bar.c <= stopPrice : bar.c >= stopPrice;
      if (hit) {
        return {
          ...base,
          exitAtMs: bar.t,
          exitPrice: stopPrice,
          exitDayKey: utcDayKey(bar.t),
          exitReason: "stop",
          returnPct: -stopLossPct,
        };
      }
    }
  }

  const exitBar = future.find((bar) => bar.t >= expiryMs);
  if (exitBar) {
    return {
      ...base,
      exitAtMs: exitBar.t,
      exitPrice: exitBar.c,
      exitDayKey: utcDayKey(exitBar.t),
      exitReason: "hold",
      returnPct: directionalReturnPct(input.direction, input.openPrice, exitBar.c),
    };
  }

  // If the hold period is already over and no close printed after entry, there is no data.
  if (expiryMs <= opts.nowMs && future.length === 0) return base;

  const last = future.length > 0 ? future[future.length - 1] : null;
  return {
    ...base,
    exitReason: "open",
    exitPrice: last ? last.c : input.openPrice,
    returnPct: last ? directionalReturnPct(input.direction, input.openPrice, last.c) : 0,
  };
}

function markOnDay(plan: FollowCallPlan, dayKey: string): { price: number; returnPct: number } {
  let price: number | null = null;
  for (const bar of cleanCloses(plan.closes)) {
    if (bar.t <= plan.openAtMs) continue;
    if (utcDayKey(bar.t) > dayKey) break;
    price = bar.c;
  }
  if (price == null) return { price: plan.openPrice, returnPct: 0 };
  return { price, returnPct: directionalReturnPct(plan.direction, plan.openPrice, price) };
}

function enumerateDays(startKey: string, endKey: string): string[] {
  const start = Date.parse(`${startKey}T00:00:00.000Z`);
  const end = Date.parse(`${endKey}T00:00:00.000Z`);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return [];
  const out: string[] = [];
  for (let ms = start; ms <= end && out.length < 400; ms += DAY_MS) out.push(utcDayKey(ms));
  return out;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/**
 * Fixed-dollar-size paper portfolio: enter calls at open (cash permitting), exit at close,
 * mark open calls daily, and compare with a BTC buy-and-hold from the first call day.
 */
export function simulateFollowPortfolio(
  plans: FollowCallPlan[],
  opts: { startCapital: number; sizePct: number; nowMs: number; btcCloses: CloseBar[] },
): ReplayPortfolioResult | null {
  const startCapital = Math.max(1, opts.startCapital);
  const size = Math.max(1, Math.min(startCapital, (startCapital * Math.max(1, Math.min(100, opts.sizePct))) / 100));
  const valid = plans
    .filter((p) => p.exitReason !== "no_data" && Number.isFinite(p.openPrice) && p.openPrice > 0)
    .sort((a, b) => a.openAtMs - b.openAtMs);
  if (valid.length === 0) return null;

  const todayKey = utcDayKey(opts.nowMs);
  const startKey = valid[0].openDayKey;
  const days = enumerateDays(startKey, todayKey);
  if (days.length === 0) return null;

  const btcBars = cleanCloses(opts.btcCloses);
  const btcBase = btcBars.find((b) => utcDayKey(b.t) >= startKey) ?? null;
  const btcOnOrBefore = (dayKey: string): number | null => {
    let close: number | null = null;
    for (const bar of btcBars) {
      if (utcDayKey(bar.t) <= dayKey) close = bar.c;
      else break;
    }
    return close;
  };

  const entriesByDay = new Map<string, FollowCallPlan[]>();
  for (const p of valid) {
    const list = entriesByDay.get(p.openDayKey) ?? [];
    list.push(p);
    entriesByDay.set(p.openDayKey, list);
  }
  for (const list of entriesByDay.values()) list.sort((a, b) => a.openAtMs - b.openAtMs);

  let cash = startCapital;
  let skipped = 0;
  const active = new Map<number, FollowCallPlan>();
  const closed = new Map<number, ReplayTradeResult>();
  const points: ReplayPoint[] = [];

  for (const day of days) {
    for (const plan of entriesByDay.get(day) ?? []) {
      if (cash + 1e-9 >= size) {
        cash -= size;
        active.set(plan.positionId, plan);
      } else {
        skipped += 1;
      }
    }
    const exiting = Array.from(active.values())
      .filter((p) => p.exitDayKey === day && p.exitAtMs != null && p.returnPct != null)
      .sort((a, b) => (a.exitAtMs ?? 0) - (b.exitAtMs ?? 0));
    for (const plan of exiting) {
      const ret = plan.returnPct ?? 0;
      const pnl = (size * ret) / 100;
      cash += size + pnl;
      active.delete(plan.positionId);
      closed.set(plan.positionId, {
        positionId: plan.positionId,
        traderId: plan.traderId,
        traderHandle: plan.traderHandle,
        traderName: plan.traderName,
        assetId: plan.assetId,
        symbol: plan.symbol,
        assetName: plan.assetName,
        direction: plan.direction,
        openAtMs: plan.openAtMs,
        exitAtMs: plan.exitAtMs,
        entryPrice: plan.openPrice,
        exitPrice: plan.exitPrice ?? plan.openPrice,
        returnPct: ret,
        pnlDollar: pnl,
        status: plan.exitReason === "stop" ? "stop" : "hold",
        openPriceStatus: plan.openPriceStatus,
      });
    }

    let openValue = 0;
    for (const plan of active.values()) {
      const mark = markOnDay(plan, day);
      openValue += size * (1 + mark.returnPct / 100);
    }
    const equity = cash + openValue;
    const btcClose = btcBase ? btcOnOrBefore(day) : null;
    const btcValue =
      btcBase && btcClose != null ? startCapital * (btcClose / btcBase.c) : null;
    points.push({
      date: day,
      equity: round2(equity),
      btc: btcValue != null ? round2(btcValue) : null,
    });
  }

  const trades: ReplayTradeResult[] = [];
  for (const plan of valid) {
    const done = closed.get(plan.positionId);
    if (done) {
      trades.push(done);
      continue;
    }
    if (!active.has(plan.positionId)) continue; // skipped because cash was deployed elsewhere
    const mark = markOnDay(plan, todayKey);
    trades.push({
      positionId: plan.positionId,
      traderId: plan.traderId,
      traderHandle: plan.traderHandle,
      traderName: plan.traderName,
      assetId: plan.assetId,
      symbol: plan.symbol,
      assetName: plan.assetName,
      direction: plan.direction,
      openAtMs: plan.openAtMs,
      exitAtMs: null,
      entryPrice: plan.openPrice,
      exitPrice: mark.price,
      returnPct: mark.returnPct,
      pnlDollar: (size * mark.returnPct) / 100,
      status: "open",
      openPriceStatus: plan.openPriceStatus,
    });
  }
  trades.sort((a, b) => b.openAtMs - a.openAtMs);

  const closedTrades = trades.filter((t) => t.status !== "open");
  const wins = closedTrades.filter((t) => t.returnPct > 0).length;
  const losses = closedTrades.length - wins;
  const grossWin = closedTrades
    .filter((t) => t.returnPct > 0)
    .reduce((sum, t) => sum + t.returnPct, 0);
  const grossLoss = Math.abs(
    closedTrades.filter((t) => t.returnPct < 0).reduce((sum, t) => sum + t.returnPct, 0),
  );
  const winRatePct = closedTrades.length > 0 ? (wins / closedTrades.length) * 100 : null;
  const profitFactor = grossLoss > 0 ? grossWin / grossLoss : null;
  const avgClosedReturnPct =
    closedTrades.length > 0
      ? closedTrades.reduce((sum, t) => sum + t.returnPct, 0) / closedTrades.length
      : null;

  const endEquity = points[points.length - 1]?.equity ?? startCapital;
  const totalReturnPct = (endEquity / startCapital - 1) * 100;
  let btcLast: number | null = null;
  for (let i = points.length - 1; i >= 0; i -= 1) {
    if (points[i].btc != null) {
      btcLast = points[i].btc;
      break;
    }
  }
  const btcReturnPct = btcBase && btcLast != null ? (btcLast / startCapital - 1) * 100 : null;
  const edgePct = btcReturnPct != null ? totalReturnPct - btcReturnPct : null;

  let peak = points[0]?.equity ?? startCapital;
  let maxDrawdownPct = 0;
  for (const point of points) {
    if (point.equity > peak) peak = point.equity;
    if (peak > 0) {
      const dd = (point.equity / peak - 1) * 100;
      if (dd < maxDrawdownPct) maxDrawdownPct = dd;
    }
  }

  return {
    points,
    endEquity,
    totalReturnPct,
    btcReturnPct,
    edgePct,
    maxDrawdownPct,
    closedTrades: closedTrades.length,
    wins,
    losses,
    winRatePct,
    profitFactor,
    grossWin,
    grossLoss,
    avgClosedReturnPct,
    callsTotal: valid.length,
    callsTaken: trades.length,
    callsSkipped: skipped,
    openCalls: trades.length - closedTrades.length,
    stoppedCalls: trades.filter((t) => t.status === "stop").length,
    windowStart: days[0] ?? null,
    windowEnd: days[days.length - 1] ?? todayKey,
    trades,
  };
}
