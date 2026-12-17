// CRUX Rules Curve — a real, forward paper equity curve built only from tickets the gate
// actually approved (no overrides) on the production store.
//
// $1,000 starts on the day of the first armed ticket; open tickets are marked to live
// Hyperliquid / Yahoo prices, closed tickets exit at their close snapshot, and the curve
// is equal-weight daily across the tickets active that day. BTC is the benchmark.
// No fabricated history: legacy tickets without a stored lock price use the real 1h close
// before arm (labelled), duplicate theses are collapsed to the first ticket, and overrides
// are excluded from the rules curve. If there is no usable ticket yet, the API says so.

import "server-only";
import {
  START_VALUE,
  simulateRulesCurve,
  type CurveBenchmarkInput,
  type CurveTicketInput,
} from "./equity-math";
import { fetchAssetsByIds } from "./hydrate";
import { getCloseAtTime, getDailyCloseSeries, getLiveQuoteForAsset } from "./market";
import { readState } from "./store";
import type {
  AssetInfo,
  RulesCurveData,
  RulesCurvePosition,
  WatchbookTicket,
} from "./types";

const DAYS_OF_HISTORY = 40;

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function emptyCurve(counts: {
  duplicatesCollapsed: number;
  overridesExcluded: number;
  degraded?: string[];
}): RulesCurveData {
  return {
    generatedAt: new Date().toISOString(),
    hasCurve: false,
    dates: [],
    crux: [],
    btc: [],
    summary: {
      startValue: START_VALUE,
      cruxEnd: null,
      cruxReturnPct: null,
      btcEnd: null,
      btcReturnPct: null,
      edgePct: null,
      cruxMaxDDPct: null,
      btcMaxDDPct: null,
      windowStart: null,
      windowEnd: null,
      days: 0,
      ticketsIncluded: 0,
      openIncluded: 0,
      closedIncluded: 0,
      duplicatesCollapsed: counts.duplicatesCollapsed,
      overridesExcluded: counts.overridesExcluded,
    },
    positions: [],
    degraded: counts.degraded ?? [],
  };
}

interface TicketBuild {
  input: CurveTicketInput;
  position: RulesCurvePosition;
  open: boolean;
}

export async function buildRulesCurve(): Promise<RulesCurveData> {
  const state = await readState();
  const degraded: string[] = [];
  const all = [...(state.tickets ?? [])].sort((a, b) =>
    a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : 0,
  );

  const approved = all.filter((t) => t.gateVerdictAtCreation === "APPROVED");
  const overridesExcluded = all.length - approved.length;

  // One ticket per thesis on the curve: keep the earliest approved ticket.
  const seenTheses = new Set<number>();
  const unique: WatchbookTicket[] = [];
  for (const t of approved) {
    if (seenTheses.has(t.thesisId)) continue;
    seenTheses.add(t.thesisId);
    unique.push(t);
  }
  const duplicatesCollapsed = approved.length - unique.length;
  if (unique.length === 0) {
    return emptyCurve({ duplicatesCollapsed, overridesExcluded });
  }

  const assetIds = Array.from(new Set(unique.map((t) => t.assetId)));
  const assets = await fetchAssetsByIds(assetIds).catch(() => new Map<number, AssetInfo>());

  const btcPick = { symbol: "BTC", assetClass: "crypto", resolvedAssetClass: "crypto" };
  const btcPromise: Promise<CurveBenchmarkInput | null> = (async () => {
    try {
      const candles = await getDailyCloseSeries(btcPick, DAYS_OF_HISTORY);
      const quote = await getLiveQuoteForAsset({
        id: 1,
        name: "Bitcoin",
        slug: null,
        symbol: "BTC",
        assetClass: "crypto",
        resolvedAssetClass: "crypto",
      }).catch(() => null);
      return { candles, livePrice: quote?.price ?? null };
    } catch {
      degraded.push("BTC benchmark unavailable right now.");
      return null;
    }
  })();

  const builds = await Promise.all(
    unique.map(async (t): Promise<TicketBuild | null> => {
      const asset = assets.get(t.assetId);
      if (!asset || !asset.symbol || asset.symbol.startsWith("#")) {
        degraded.push(`${t.assetSymbol}: asset metadata unavailable — skipped in curve.`);
        return null;
      }
      const armMs = Date.parse(t.createdAt);
      if (!Number.isFinite(armMs)) return null;

      // Arm-time reference: stored lock price, else the real 1h close before arm.
      let entryPrice = t.lockedAtPrice ?? null;
      let entrySource: string | null =
        t.lockedAtPrice != null
          ? t.lockPriceSource === "live_quote_at_arm"
            ? "Live quote at entry"
            : "Lock snapshot"
          : null;
      if (entryPrice == null) {
        try {
          const back = await getCloseAtTime(asset, armMs);
          if (back) {
            entryPrice = back.price;
            entrySource = back.source;
          }
        } catch {
          // leave null → skipped below
        }
      }
      if (entryPrice == null || entryPrice <= 0) {
        degraded.push(`${asset.symbol}: no entry-time price reference - skipped in curve.`);
        return null;
      }

      // Exit reference for closed tickets.
      let status: "OPEN" | "CLOSED" = t.status === "CLOSED" ? "CLOSED" : "OPEN";
      let closeMs: number | null = null;
      let exitPrice: number | null = null;
      if (status === "CLOSED") {
        const cms = t.closedAt ? Date.parse(t.closedAt) : NaN;
        if (Number.isFinite(cms)) {
          closeMs = cms;
          exitPrice = t.closedPrice ?? null;
          if (exitPrice == null) {
            try {
              const back = await getCloseAtTime(asset, cms);
              if (back) exitPrice = back.price;
            } catch {
              // fall back to the daily close in the simulation
            }
          }
        } else {
          // No close timestamp on record: keep marking it as open rather than guessing.
          status = "OPEN";
        }
      }

      let candles: { t: number; c: number }[];
      try {
        candles = await getDailyCloseSeries(asset, DAYS_OF_HISTORY);
      } catch {
        degraded.push(`${asset.symbol}: daily price series unavailable — skipped in curve.`);
        return null;
      }
      if (candles.length === 0) {
        degraded.push(`${asset.symbol}: no daily closes — skipped in curve.`);
        return null;
      }

      let livePrice: number | null = null;
      let priceSource: string | null = null;
      if (status === "OPEN") {
        try {
          const q = await getLiveQuoteForAsset(asset);
          if (q) {
            livePrice = q.price;
            priceSource = q.source;
          }
        } catch {
          // mark falls back to the latest daily close
        }
      }

      const dir = t.direction === "SHORT" ? -1 : 1;
      const mark =
        status === "CLOSED"
          ? (exitPrice ?? candles[candles.length - 1]?.c ?? null)
          : (livePrice ?? candles[candles.length - 1]?.c ?? null);
      const returnPct =
        mark != null && entryPrice > 0 ? round2(dir * (mark / entryPrice - 1) * 100) : null;

      return {
        open: status === "OPEN",
        input: {
          id: t.id,
          thesisId: t.thesisId,
          assetId: t.assetId,
          symbol: asset.symbol,
          direction: t.direction,
          status,
          armMs,
          closeMs,
          entryPrice,
          exitPrice,
          candles,
          livePrice: status === "OPEN" ? livePrice : null,
        },
        position: {
          ticketId: t.id,
          thesisId: t.thesisId,
          assetId: t.assetId,
          symbol: asset.symbol,
          direction: t.direction,
          status,
          armedAt: t.createdAt,
          closedAt: status === "CLOSED" ? t.closedAt : null,
          entryPrice,
          entrySource,
          exitPrice: status === "CLOSED" ? exitPrice : null,
          currentPrice: mark,
          returnPct,
          priceSource: status === "CLOSED" ? "Exit snapshot" : priceSource,
        },
      };
    }),
  );

  const btc = await btcPromise;
  const ok = builds.filter((b): b is TicketBuild => b !== null);
  if (ok.length === 0) {
    return emptyCurve({ duplicatesCollapsed, overridesExcluded, degraded });
  }

  const sim = simulateRulesCurve({
    tickets: ok.map((b) => b.input),
    btc,
    nowMs: Date.now(),
  });
  if (sim.dates.length === 0 || sim.cruxEnd == null) {
    return emptyCurve({ duplicatesCollapsed, overridesExcluded, degraded });
  }

  const included = new Set(sim.includedIds);
  const positions = ok
    .filter((b) => included.has(b.input.id))
    .map((b) => b.position)
    .sort((a, b) => (a.armedAt < b.armedAt ? -1 : 1));

  const edgePct =
    sim.cruxReturnPct != null && sim.btcReturnPct != null
      ? round2(sim.cruxReturnPct - sim.btcReturnPct)
      : null;

  return {
    generatedAt: new Date().toISOString(),
    hasCurve: positions.length > 0,
    dates: sim.dates,
    crux: sim.crux,
    btc: sim.btc,
    summary: {
      startValue: START_VALUE,
      cruxEnd: sim.cruxEnd,
      cruxReturnPct: sim.cruxReturnPct,
      btcEnd: sim.btcEnd,
      btcReturnPct: sim.btcReturnPct,
      edgePct,
      cruxMaxDDPct: sim.cruxMaxDDPct,
      btcMaxDDPct: sim.btcMaxDDPct,
      windowStart: sim.windowStart,
      windowEnd: sim.windowEnd,
      days: sim.days,
      ticketsIncluded: positions.length,
      openIncluded: positions.filter((p) => p.status === "OPEN").length,
      closedIncluded: positions.filter((p) => p.status === "CLOSED").length,
      duplicatesCollapsed,
      overridesExcluded,
    },
    positions,
    degraded,
  };
}
