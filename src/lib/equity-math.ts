// Pure math for the CRUX Rules Curve: an equal-weight, daily-rebalanced paper portfolio
// built from real armed paper tickets (entry at arm price, exit at the close snapshot,
// mark-to-market while open) versus BTC over the same window.
// No network, no React, no Next.js — every number is reproducible and unit-tested.

export interface DailyClose {
  t: number;
  c: number;
}

export interface CurveTicketInput {
  id: string;
  thesisId: number;
  assetId: number;
  symbol: string;
  direction: "LONG" | "SHORT";
  status: "OPEN" | "CLOSED";
  armMs: number;
  closeMs: number | null;
  entryPrice: number;
  exitPrice: number | null;
  candles: DailyClose[];
  livePrice: number | null;
}

export interface CurveBenchmarkInput {
  candles: DailyClose[];
  livePrice: number | null;
}

export interface EquitySimulation {
  dates: string[];
  crux: number[];
  btc: (number | null)[];
  includedIds: string[];
  cruxEnd: number | null;
  cruxReturnPct: number | null;
  btcEnd: number | null;
  btcReturnPct: number | null;
  cruxMaxDDPct: number | null;
  btcMaxDDPct: number | null;
  windowStart: string | null;
  windowEnd: string | null;
  days: number;
}

export const START_VALUE = 1000;
const DAY_MS = 86_400_000;

export function utcDayKey(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

export function utcDayMs(key: string): number {
  return Date.parse(`${key}T00:00:00.000Z`);
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/** Last daily close at or before the end of `ms`'s UTC day (candles ascending by t). */
function closeAsOfDay(candles: DailyClose[], dayEndMs: number): number | null {
  let last: number | null = null;
  for (const c of candles) {
    if (c.t <= dayEndMs && Number.isFinite(c.c) && c.c > 0) last = c.c;
    else if (c.t > dayEndMs) break;
  }
  return last;
}

function maxDrawdownPct(values: number[]): number | null {
  if (values.length === 0) return null;
  let peak = values[0];
  let dd = 0;
  for (const v of values) {
    if (v > peak) peak = v;
    if (peak > 0) dd = Math.min(dd, v / peak - 1);
  }
  return round2(dd * 100);
}

const EMPTY: EquitySimulation = {
  dates: [],
  crux: [],
  btc: [],
  includedIds: [],
  cruxEnd: null,
  cruxReturnPct: null,
  btcEnd: null,
  btcReturnPct: null,
  cruxMaxDDPct: null,
  btcMaxDDPct: null,
  windowStart: null,
  windowEnd: null,
  days: 0,
};

export function simulateRulesCurve(params: {
  tickets: CurveTicketInput[];
  btc: CurveBenchmarkInput | null;
  nowMs?: number;
}): EquitySimulation {
  const nowMs = params.nowMs ?? Date.now();
  const tickets = params.tickets.filter(
    (t) =>
      Number.isFinite(t.armMs) &&
      t.armMs <= nowMs &&
      Number.isFinite(t.entryPrice) &&
      t.entryPrice > 0 &&
      t.candles.length > 0,
  );
  if (tickets.length === 0) return EMPTY;

  const startKey = tickets
    .map((t) => utcDayKey(t.armMs))
    .sort()[0];
  const endKey = utcDayKey(nowMs);
  const startMs = utcDayMs(startKey);
  const endMs = utcDayMs(endKey);
  const dates: string[] = [];
  for (let ms = startMs; ms <= endMs; ms += DAY_MS) dates.push(utcDayKey(ms));
  if (dates.length === 0) return EMPTY;
  const n = dates.length;
  const last = n - 1;
  const dayEnd = (i: number) => utcDayMs(dates[i]) + DAY_MS - 1;

  // Per-ticket daily marks and daily directional returns.
  const ticketReturns: (number | null)[][] = [];
  const includedIds: string[] = [];

  for (const t of tickets) {
    const idxArm = dates.indexOf(utcDayKey(t.armMs));
    if (idxArm < 0) continue;
    const dir = t.direction === "SHORT" ? -1 : 1;
    const candles = [...t.candles].sort((a, b) => a.t - b.t);

    let idxClose: number | null = null;
    if (t.status === "CLOSED" && t.closeMs != null && Number.isFinite(t.closeMs)) {
      const closeKey = utcDayKey(Math.min(t.closeMs, nowMs));
      idxClose = dates.indexOf(closeKey);
      if (idxClose < idxArm) idxClose = idxArm;
    }

    const val: (number | null)[] = new Array(n).fill(null);
    val[idxArm] = t.entryPrice;
    const stop = idxClose ?? last;
    for (let i = idxArm + 1; i <= stop; i++) {
      if (idxClose != null && i === idxClose) {
        const exit =
          t.exitPrice != null && t.exitPrice > 0
            ? t.exitPrice
            : closeAsOfDay(candles, dayEnd(i)) ?? val[i - 1] ?? t.entryPrice;
        val[i] = exit;
      } else {
        val[i] = closeAsOfDay(candles, dayEnd(i)) ?? val[i - 1] ?? t.entryPrice;
      }
    }
    if (idxClose == null && t.livePrice != null && t.livePrice > 0) {
      // Open tickets are marked to the live quote at the right edge of the curve.
      val[last] = t.livePrice;
    }

    const rets: (number | null)[] = new Array(n).fill(null);
    for (let i = 1; i < n; i++) {
      const active = i > idxArm && (idxClose == null || i <= idxClose);
      if (!active) continue;
      const prev = val[i - 1];
      const cur = val[i];
      if (prev != null && prev > 0 && cur != null && cur > 0) {
        rets[i] = dir * (cur / prev - 1);
      }
    }
    ticketReturns.push(rets);
    includedIds.push(t.id);
  }

  if (includedIds.length === 0) return EMPTY;

  // Equal-weight daily rebalanced portfolio of the tickets active that day.
  const crux: number[] = [];
  let eq = START_VALUE;
  crux.push(START_VALUE);
  for (let i = 1; i < n; i++) {
    const rets = ticketReturns
      .map((r) => r[i])
      .filter((r): r is number => r != null && Number.isFinite(r));
    if (rets.length > 0) {
      const avg = rets.reduce((a, b) => a + b, 0) / rets.length;
      eq = eq * (1 + avg);
    }
    crux.push(round2(eq));
  }

  // BTC benchmark over the same dates.
  let btc: (number | null)[] = new Array(n).fill(null);
  let btcEnd: number | null = null;
  let btcReturnPct: number | null = null;
  let btcMaxDDPct: number | null = null;
  if (params.btc && params.btc.candles.length > 0) {
    const c = [...params.btc.candles].sort((a, b) => a.t - b.t);
    const vals: (number | null)[] = [];
    for (let i = 0; i < n; i++) {
      if (i === last && params.btc.livePrice != null && params.btc.livePrice > 0) {
        vals.push(params.btc.livePrice);
      } else {
        vals.push(closeAsOfDay(c, dayEnd(i)));
      }
    }
    const anchor = vals.find((v): v is number => v != null && v > 0) ?? null;
    if (anchor != null) {
      // Carry the anchor back to the first date so the benchmark starts at $1,000 too.
      btc = vals.map((v) => (v != null && v > 0 ? round2((START_VALUE * v) / anchor) : START_VALUE));
      const nums = btc.filter((v): v is number => v != null);
      btcEnd = nums.length > 0 ? nums[nums.length - 1] : null;
      btcReturnPct = btcEnd != null ? round2((btcEnd / START_VALUE - 1) * 100) : null;
      btcMaxDDPct = maxDrawdownPct(nums);
    }
  }

  const cruxEnd = crux[last];
  return {
    dates,
    crux,
    btc,
    includedIds,
    cruxEnd,
    cruxReturnPct: round2((cruxEnd / START_VALUE - 1) * 100),
    btcEnd,
    btcReturnPct,
    cruxMaxDDPct: maxDrawdownPct(crux),
    btcMaxDDPct,
    windowStart: dates[0],
    windowEnd: dates[last],
    days: n,
  };
}
