import { describe, expect, it } from "vitest";
import {
  START_VALUE,
  simulateRulesCurve,
  utcDayKey,
  utcDayMs,
  type CurveTicketInput,
} from "../lib/equity-math";

const d = (key: string) => utcDayMs(key);

function ticket(p: Partial<CurveTicketInput> = {}): CurveTicketInput {
  return {
    id: "t1",
    thesisId: 1,
    assetId: 1,
    symbol: "BTC",
    direction: "LONG",
    status: "OPEN",
    armMs: d("2026-12-15") + 20 * 3_600_000,
    closeMs: null,
    entryPrice: 100,
    exitPrice: null,
    candles: [
      { t: d("2026-12-15"), c: 100 },
      { t: d("2026-12-16"), c: 110 },
      { t: d("2026-12-17"), c: 120 },
    ],
    livePrice: 121,
    ...p,
  };
}

const BTC = {
  candles: [
    { t: d("2026-12-15"), c: 50_000 },
    { t: d("2026-12-16"), c: 55_000 },
    { t: d("2026-12-17"), c: 60_000 },
  ],
  livePrice: 60_500,
};

describe("simulateRulesCurve", () => {
  it("compounds a single long ticket from arm price to live marks", () => {
    const r = simulateRulesCurve({
      tickets: [ticket()],
      btc: BTC,
      nowMs: d("2026-12-17") + 12 * 3_600_000,
    });
    expect(r.dates).toEqual(["2026-12-15", "2026-12-16", "2026-12-17"]);
    expect(r.crux).toEqual([1000, 1100, 1210]);
    expect(r.cruxReturnPct).toBe(21);
    expect(r.cruxMaxDDPct).toBe(0);
    expect(r.btc).toEqual([1000, 1100, 1210]);
    expect(r.btcReturnPct).toBe(21);
    expect(r.includedIds).toEqual(["t1"]);
    expect(r.windowStart).toBe("2026-12-15");
    expect(r.windowEnd).toBe("2026-12-17");
    expect(r.days).toBe(3);
  });

  it("flips the daily return for shorts", () => {
    const r = simulateRulesCurve({
      tickets: [
        ticket({
          direction: "SHORT",
          candles: [
            { t: d("2026-12-15"), c: 100 },
            { t: d("2026-12-16"), c: 90 },
            { t: d("2026-12-17"), c: 90 },
          ],
          livePrice: 90,
        }),
      ],
      btc: null,
      nowMs: d("2026-12-17") + 3_600_000,
    });
    expect(r.crux).toEqual([1000, 1100, 1100]);
    expect(r.cruxReturnPct).toBe(10);
    expect(r.btc.every((v) => v === null)).toBe(true);
    expect(r.btcReturnPct).toBeNull();
  });

  it("equal-weights and daily-rebalances across the tickets active that day", () => {
    const a = ticket({ id: "a", candles: [{ t: d("2026-12-15"), c: 100 }, { t: d("2026-12-16"), c: 110 }, { t: d("2026-12-17"), c: 110 }], livePrice: 110 });
    // B enters a day later at 50 and drops to 49 → -2% on day 3 while A is flat.
    const b = ticket({
      id: "b",
      armMs: d("2026-12-16") + 10 * 3_600_000,
      entryPrice: 50,
      candles: [{ t: d("2026-12-15"), c: 50 }, { t: d("2026-12-16"), c: 50 }, { t: d("2026-12-17"), c: 49 }],
      livePrice: 49,
    });
    const r = simulateRulesCurve({ tickets: [a, b], btc: null, nowMs: d("2026-12-17") + 2 * 3_600_000 });
    expect(r.crux[0]).toBe(1000);
    expect(r.crux[1]).toBe(1100); // only A is active on day 2
    // day 3: A 0%, B 49/50-1 = -2% → avg -1% → 1100 * 0.99 = 1089
    expect(r.crux[2]).toBe(1089);
    expect(r.includedIds).toEqual(["a", "b"]);
  });

  it("exits a closed ticket at its exit snapshot and stops marking it afterwards", () => {
    const r = simulateRulesCurve({
      tickets: [
        ticket({
          status: "CLOSED",
          closeMs: d("2026-12-16") + 15 * 3_600_000,
          exitPrice: 118,
          livePrice: null,
        }),
      ],
      btc: null,
      nowMs: d("2026-12-17") + 3_600_000,
    });
    // Day 2 marks to the actual exit snapshot 118 (+18%), not the 110 daily close.
    // Day 3: the ticket is closed, so the 120 close does not move the curve.
    expect(r.crux).toEqual([1000, 1180, 1180]);
    expect(r.cruxReturnPct).toBe(18);
  });

  it("falls back to the daily close when a closed ticket has no stored exit price", () => {
    const r = simulateRulesCurve({
      tickets: [
        ticket({ status: "CLOSED", closeMs: d("2026-12-16") + 15 * 3_600_000, exitPrice: null, livePrice: null }),
      ],
      btc: null,
      nowMs: d("2026-12-17") + 3_600_000,
    });
    expect(r.crux).toEqual([1000, 1100, 1100]);
  });

  it("computes max drawdown from the equity peaks", () => {
    const r = simulateRulesCurve({
      tickets: [
        ticket({
          candles: [
            { t: d("2026-12-15"), c: 100 },
            { t: d("2026-12-16"), c: 120 },
            { t: d("2026-12-17"), c: 90 },
          ],
          livePrice: 90,
        }),
      ],
      btc: null,
      nowMs: d("2026-12-17") + 3_600_000,
    });
    // 1000 → 1200 (+20%) → 1200 * 0.75 = 900 (-25% from peak)
    expect(r.crux).toEqual([1000, 1200, 900]);
    expect(r.cruxMaxDDPct).toBe(-25);
  });

  it("stays flat when no ticket is armed and handles single-day windows", () => {
    expect(simulateRulesCurve({ tickets: [], btc: BTC, nowMs: Date.now() }).dates).toEqual([]);
    const r = simulateRulesCurve({
      tickets: [ticket({ armMs: d("2026-12-17") + 2 * 3_600_000 })],
      btc: { candles: [{ t: d("2026-12-17"), c: 60_000 }], livePrice: 61_000 },
      nowMs: d("2026-12-17") + 6 * 3_600_000,
    });
    expect(r.dates).toEqual(["2026-12-17"]);
    expect(r.crux).toEqual([START_VALUE]);
    expect(r.cruxReturnPct).toBe(0);
    expect(r.btc).toEqual([1000]);
    expect(r.btcReturnPct).toBe(0);
  });

  it("uses UTC day keys", () => {
    expect(utcDayKey(Date.parse("2026-12-15T23:59:59.000Z"))).toBe("2026-12-15");
    expect(utcDayKey(Date.parse("2026-12-16T00:00:00.000Z"))).toBe("2026-12-16");
    expect(utcDayMs("2026-12-15")).toBe(Date.parse("2026-12-15T00:00:00.000Z"));
  });
});
