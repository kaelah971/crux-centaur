import { describe, expect, it } from "vitest";
import {
  aggregateBacktest,
  directionalReturnPct,
  mean,
  median,
  sideReturnPct,
  summarizePositions,
  summarizeTrackRows,
} from "../lib/book-engine";
import { computeTradeRead } from "../lib/trade-read";
import type {
  BacktestRow,
  OpenPositionRow,
  TrackRecordRow,
} from "../lib/types";

function pos(p: Partial<OpenPositionRow>): OpenPositionRow {
  return {
    id: 1,
    direction: "long",
    openAt: "2026-12-15T00:00:00.000Z",
    openPrice: 100,
    currentPrice: 110,
    currentReturnPercentage: 10,
    traderId: 1,
    assetId: 1,
    ...p,
  };
}

describe("directionalReturnPct", () => {
  it("flips the sign for shorts", () => {
    expect(directionalReturnPct("LONG", 100, 110)).toBe(10);
    expect(directionalReturnPct("SHORT", 100, 90)).toBe(10);
    expect(directionalReturnPct("SHORT", 100, 110)).toBe(-10);
    expect(directionalReturnPct("long", 100, 100)).toBe(0);
  });
  it("returns null when prices are missing or invalid", () => {
    expect(directionalReturnPct("LONG", null, 100)).toBeNull();
    expect(directionalReturnPct("LONG", 0, 100)).toBeNull();
    expect(directionalReturnPct("LONG", 100, undefined)).toBeNull();
  });
});

describe("mean / median", () => {
  it("handles empty, odd and even lists", () => {
    expect(mean([])).toBeNull();
    expect(median([])).toBeNull();
    expect(mean([2, 4, 6])).toBe(4);
    expect(median([5, 1, 3])).toBe(3);
    expect(median([4, 1, 3, 2])).toBe(2.5);
  });
});

describe("summarizePositions", () => {
  it("counts rows, distinct holders and return stats for one asset only", () => {
    const rows: OpenPositionRow[] = [
      pos({ id: 1, direction: "long", traderId: 10, currentReturnPercentage: 10 }),
      pos({ id: 2, direction: "long", traderId: 10, currentReturnPercentage: 20 }),
      pos({ id: 3, direction: "short", traderId: 11, currentReturnPercentage: -5 }),
      pos({ id: 4, direction: "long", traderId: 12, currentReturnPercentage: null }),
      pos({ id: 5, direction: "long", traderId: 13, assetId: 2, currentReturnPercentage: 999 }),
    ];
    const s = summarizePositions(1, rows, true);
    expect(s.assetId).toBe(1);
    expect(s.openLongCount).toBe(3);
    expect(s.openShortCount).toBe(1);
    expect(s.totalOpen).toBe(4);
    expect(s.distinctHolders).toBe(3);
    expect(s.avgOpenReturnPct).toBe(8.33);
    expect(s.medianOpenReturnPct).toBe(10);
    expect(s.truncated).toBe(true);
    expect(s.rowsSampled).toBe(4);
  });

  it("returns zeroed counts for an asset with no open rows", () => {
    const s = summarizePositions(9, [pos({})]);
    expect(s.totalOpen).toBe(0);
    expect(s.avgOpenReturnPct).toBeNull();
    expect(s.distinctHolders).toBe(0);
  });
});

function tr(p: Partial<TrackRecordRow>): TrackRecordRow {
  return {
    ticketId: "t1",
    assetId: 1,
    thesisId: 100,
    assetSymbol: "BTC",
    direction: "LONG",
    thesisTitle: "Thesis",
    status: "ARMED",
    armedAt: "2026-12-15T10:00:00.000Z",
    closedAt: null,
    entryPrice: 100,
    entrySource: "lock snapshot",
    currentPrice: 110,
    returnPct: 10,
    exitPrice: null,
    exitReturnPct: null,
    priceSource: "Hyperliquid",
    isOpen: true,
    ...p,
  };
}

describe("summarizeTrackRows", () => {
  it("separates open marks from closed exits and computes win rate", () => {
    const rows: TrackRecordRow[] = [
      tr({ ticketId: "a", isOpen: true, returnPct: 10 }),
      tr({ ticketId: "b", isOpen: true, returnPct: -4 }),
      tr({
        ticketId: "c",
        isOpen: false,
        status: "CLOSED",
        returnPct: null,
        exitReturnPct: 20,
        closedAt: "2026-12-16T10:00:00.000Z",
      }),
      tr({
        ticketId: "d",
        isOpen: false,
        status: "CLOSED",
        returnPct: null,
        exitReturnPct: -10,
        closedAt: "2026-12-16T11:00:00.000Z",
      }),
      tr({
        ticketId: "e",
        isOpen: true,
        status: "KILL_SWITCH_TRIGGERED",
        returnPct: null,
        armedAt: "2026-12-14T09:00:00.000Z",
      }),
    ];
    const s = summarizeTrackRows(rows);
    expect(s.total).toBe(5);
    expect(s.open).toBe(3);
    expect(s.closed).toBe(2);
    expect(s.triggered).toBe(1);
    expect(s.pricedTickets).toBe(4);
    expect(s.avgOpenReturnPct).toBe(3);
    expect(s.closedWinRatePct).toBe(50);
    expect(s.closedCount).toBe(2);
    expect(s.winners).toBe(1);
    expect(s.losers).toBe(1);
    expect(s.avgReturnAllPct).toBe(4); // (10 - 4 + 20 - 10) / 4
    expect(s.firstArmedAt).toBe("2026-12-14T09:00:00.000Z");
    expect(s.btcReturnSinceFirstArmPct).toBeNull();
  });

  it("reports null stats when nothing is priced", () => {
    const s = summarizeTrackRows([tr({ returnPct: null, isOpen: true })]);
    expect(s.avgOpenReturnPct).toBeNull();
    expect(s.avgReturnAllPct).toBeNull();
    expect(s.closedWinRatePct).toBeNull();
  });
});

function bt(p: Partial<BacktestRow>): BacktestRow {
  return {
    thesisId: 1,
    assetSymbol: "NVDA",
    assetName: "NVIDIA",
    side: "long",
    title: "Thesis",
    category: "AI",
    endReason: "invalidated",
    endedAt: "2026-12-14T10:00:00.000Z",
    backerCount: 3,
    hasWrongIf: true,
    directional: true,
    citations: 2,
    returnSinceEndPct: -5,
    return1dAfterEndPct: -2,
    ...p,
  };
}

describe("sideReturnPct / aggregateBacktest", () => {
  it("flips price moves for short theses", () => {
    expect(sideReturnPct("long", 100, 90)).toBe(-10);
    expect(sideReturnPct("short", 100, 90)).toBe(10);
    expect(sideReturnPct("short", 100, 110)).toBe(-10);
    expect(sideReturnPct("long", 0, 100)).toBeNull();
  });

  it("aggregates directional rows by end reason and counts how often the move kept going against the thesis", () => {
    const rows: BacktestRow[] = [
      bt({ thesisId: 1, returnSinceEndPct: -5, return1dAfterEndPct: -2, endReason: "invalidated" }),
      bt({ thesisId: 2, returnSinceEndPct: -1, return1dAfterEndPct: 1, endReason: "invalidated" }),
      bt({ thesisId: 3, returnSinceEndPct: 4, return1dAfterEndPct: 3, endReason: "played_out" }),
      bt({ thesisId: 4, returnSinceEndPct: null, return1dAfterEndPct: null, endReason: "expired", hasWrongIf: false }),
      bt({
        thesisId: 5,
        directional: false,
        side: "both",
        returnSinceEndPct: null,
        return1dAfterEndPct: null,
        endReason: "invalidated",
        hasWrongIf: true,
      }),
    ];
    const s = aggregateBacktest(rows);
    expect(s.sample).toBe(5);
    expect(s.directionalSample).toBe(4);
    expect(s.nSinceEnd).toBe(3);
    expect(s.n1d).toBe(3);
    expect(s.avgSinceEndPct).toBe(-0.67); // (-5 - 1 + 4) / 3
    expect(s.medianSinceEndPct).toBe(-1);
    expect(s.keptLosingPct).toBe(66.67); // 2 of 3 below zero
    expect(s.withWrongIfPct).toBe(75); // 3 of 4 directional rows
    expect(s.byReason.map((r) => r.reason)).toEqual(["invalidated", "played_out", "expired"]);
    const inv = s.byReason[0];
    expect(inv.count).toBe(3);
    expect(inv.nSinceEnd).toBe(2);
    expect(inv.avgSinceEndPct).toBe(-3);
    expect(inv.keptLosingPct).toBe(100);
    expect(s.byReason[2].avgSinceEndPct).toBeNull();
    expect(s.byReason[2].keptLosingPct).toBeNull();
  });
});

describe("computeTradeRead", () => {
  const crowdFade = {
    assetId: 1,
    direction: "long",
    traderCount: 97,
    positionCount: 97,
    averageEntry: 59000,
    currentPrice: 44000,
    openReturnPercent: -25.4,
    net: 77,
    fadeDirection: "short",
  };

  it("labels price below the crowd's average entry as early, and above as chasing", () => {
    const early = computeTradeRead({ signals: { crowdFade }, side: "long", chaseLimitPct: 8 });
    expect(early.driftPct).toBe(-25.42);
    expect(early.driftTone).toBe("good");
    expect(early.driftHeadline).toBe("25.4% below crowd entry");
    expect(early.signalLine).toContain("Crowd long");

    const chasing = computeTradeRead({
      signals: { crowdFade: { ...crowdFade, currentPrice: 66000 } },
      side: "long",
      chaseLimitPct: 8,
    });
    expect(chasing.driftTone).toBe("warn");
    expect(chasing.driftHeadline).toBe("Chasing +11.9%");
  });

  it("handles missing signals honestly", () => {
    const read = computeTradeRead({ signals: null, side: "long" });
    expect(read.driftPct).toBeNull();
    expect(read.driftTone).toBe("mute");
    expect(read.driftHeadline).toBe("No entry reference");
    expect(read.livePrice).toBeNull();
  });
});
