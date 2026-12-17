import { describe, expect, it } from "vitest";
import {
  DAY_MS,
  planFollowCall,
  simulateFollowPortfolio,
  type CloseBar,
  type FollowCallInput,
} from "../lib/replay-math";

const T0 = Date.UTC(2026, 11, 1, 12, 0, 0);

function call(overrides: Partial<FollowCallInput> = {}): FollowCallInput {
  return {
    positionId: 1,
    traderId: 1336,
    traderHandle: "KillaXBT",
    traderName: "Killa",
    assetId: 1,
    symbol: "BTC",
    assetName: "Bitcoin",
    direction: "long",
    openAtMs: T0,
    openPrice: 100,
    openPriceStatus: "final",
    closes: [],
    ...overrides,
  };
}

function bars(...points: Array<[number, number]>): CloseBar[] {
  return points.map(([day, c]) => ({ t: T0 + day * DAY_MS, c }));
}

describe("planFollowCall", () => {
  it("exits at the first daily close on or after the hold period", () => {
    const long = planFollowCall(call({ closes: bars([1, 104], [7, 110], [8, 130]) }), {
      holdDays: 7,
      stopLossPct: 0,
      nowMs: T0 + 10 * DAY_MS,
    });
    expect(long.exitReason).toBe("hold");
    expect(long.exitAtMs).toBe(T0 + 7 * DAY_MS);
    expect(long.returnPct).toBeCloseTo(10, 6);

    const short = planFollowCall(
      call({ direction: "short", closes: bars([7, 90], [8, 70]) }),
      { holdDays: 7, stopLossPct: 0, nowMs: T0 + 10 * DAY_MS },
    );
    expect(short.exitReason).toBe("hold");
    expect(short.returnPct).toBeCloseTo(10, 6);
  });

  it("stops at the stop price when a daily close breaches the cap", () => {
    const long = planFollowCall(call({ closes: bars([1, 95], [2, 89], [7, 140]) }), {
      holdDays: 7,
      stopLossPct: 10,
      nowMs: T0 + 10 * DAY_MS,
    });
    expect(long.exitReason).toBe("stop");
    expect(long.exitPrice).toBeCloseTo(90, 6);
    expect(long.returnPct).toBe(-10);
    expect(long.exitDayKey).toBe("2026-12-03");

    const short = planFollowCall(
      call({ direction: "short", openPrice: 100, closes: bars([3, 112]) }),
      { holdDays: 7, stopLossPct: 10, nowMs: T0 + 10 * DAY_MS },
    );
    expect(short.exitReason).toBe("stop");
    expect(short.exitPrice).toBeCloseTo(110, 6);
    expect(short.returnPct).toBe(-10);
  });

  it("marks young calls to the latest close and flags expired calls with no data", () => {
    const open = planFollowCall(call({ closes: bars([1, 105], [2, 108]) }), {
      holdDays: 7,
      stopLossPct: 10,
      nowMs: T0 + 3 * DAY_MS,
    });
    expect(open.exitReason).toBe("open");
    expect(open.exitAtMs).toBeNull();
    expect(open.exitPrice).toBe(108);
    expect(open.returnPct).toBeCloseTo(8, 6);

    const noCloseYet = planFollowCall(call({ closes: [] }), {
      holdDays: 7,
      stopLossPct: 10,
      nowMs: T0 + 1 * DAY_MS,
    });
    expect(noCloseYet.exitReason).toBe("open");
    expect(noCloseYet.returnPct).toBe(0);

    const noData = planFollowCall(call({ closes: [] }), {
      holdDays: 7,
      stopLossPct: 0,
      nowMs: T0 + 20 * DAY_MS,
    });
    expect(noData.exitReason).toBe("no_data");
  });
});

describe("simulateFollowPortfolio", () => {
  it("takes calls while cash lasts, skips the rest and computes trade stats", () => {
    const exits = [110, 95, 120, 100, 150];
    const plans = exits.map((exit, i) =>
      planFollowCall(
        call({ positionId: i + 1, openAtMs: T0 + i * 1000, closes: bars([8, exit]) }),
        { holdDays: 7, stopLossPct: 0, nowMs: T0 + 10 * DAY_MS },
      ),
    );
    const btcCloses = bars([1, 100], [7, 110]);
    const result = simulateFollowPortfolio(plans, {
      startCapital: 1000,
      sizePct: 25,
      nowMs: T0 + 10 * DAY_MS,
      btcCloses,
    });
    expect(result).not.toBeNull();
    expect(result!.callsTotal).toBe(5);
    expect(result!.callsTaken).toBe(4);
    expect(result!.callsSkipped).toBe(1);
    expect(result!.closedTrades).toBe(4);
    expect(result!.wins).toBe(2);
    expect(result!.losses).toBe(2);
    expect(result!.winRatePct).toBe(50);
    expect(result!.profitFactor).toBeCloseTo(6, 6);
    expect(result!.endEquity).toBeCloseTo(1062.5, 2);
    expect(result!.totalReturnPct).toBeCloseTo(6.25, 6);
    expect(result!.btcReturnPct).toBeCloseTo(10, 6);
    expect(result!.edgePct).toBeCloseTo(-3.75, 6);
    expect(result!.trades.map((t) => t.positionId)).not.toContain(5);
    expect(result!.points[0].equity).toBe(1000);
    expect(result!.windowStart).toBe("2026-12-01");
  });

  it("tracks max drawdown and marks open positions daily", () => {
    const plan = planFollowCall(call({ closes: bars([1, 80], [2, 90]) }), {
      holdDays: 7,
      stopLossPct: 0,
      nowMs: T0 + 2 * DAY_MS + 1,
    });
    const result = simulateFollowPortfolio([plan], {
      startCapital: 1000,
      sizePct: 100,
      nowMs: T0 + 2 * DAY_MS + 1,
      btcCloses: [],
    });
    expect(result).not.toBeNull();
    expect(result!.openCalls).toBe(1);
    expect(result!.closedTrades).toBe(0);
    expect(result!.points.map((p) => p.equity)).toEqual([1000, 800, 900]);
    expect(result!.maxDrawdownPct).toBeCloseTo(-20, 6);
    expect(result!.btcReturnPct).toBeNull();
    expect(result!.winRatePct).toBeNull();
  });

  it("returns null when no call can be planned", () => {
    const plans = [call({ closes: [], openPrice: 0 })].map((c) =>
      planFollowCall(c, { holdDays: 7, stopLossPct: 0, nowMs: T0 }),
    );
    expect(
      simulateFollowPortfolio(plans, {
        startCapital: 1000,
        sizePct: 25,
        nowMs: T0 + DAY_MS,
        btcCloses: [],
      }),
    ).toBeNull();
  });
});
