// Live book monitor + paper track record.
// - Book monitor: marks every active paper ticket to live prices (Hyperliquid / Yahoo Finance),
//   checks Centaur's real open-position book for who is still holding, and returns recent alerts.
// - Track record: every ticket's paper return since lock (closed tickets keep their exit snapshot)
//   plus a BTC benchmark from the first arm date.
// All Centaur intelligence (who holds, thesis state, kill-switch reasons) stays on the ticket;
// prices only mark the paper P&L.

import "server-only";
import { directionalReturnPct, mean, summarizePositions, summarizeTrackRows } from "./book-engine";
import { describeCentaurError } from "./centaur";
import { sortedAlerts } from "./alerts";
import { fetchAssetsByIds, fetchOpenPositions } from "./hydrate";
import {
  getBtcReturnSince,
  getCloseAtTime,
  getLiveQuoteForAsset,
  type ArmCloseLookup,
  type LiveQuote,
} from "./market";
import { sortTicketsNewestFirst } from "./ledger";
import type {
  AssetInfo,
  AssetPositionSummary,
  BookMonitorData,
  BookTicketView,
  CruxAlert,
  OpenPositionRow,
  StoreState,
  TrackRecordData,
  TrackRecordRow,
  WatchbookTicket,
  WebhookEventLog,
} from "./types";

async function quotesForAssets(assetIds: number[]): Promise<{
  quotes: Map<number, LiveQuote>;
  assets: Map<number, AssetInfo>;
  errors: string[];
}> {
  const errors: string[] = [];
  const assets = await fetchAssetsByIds(assetIds).catch(() => new Map<number, AssetInfo>());
  const quotes = new Map<number, LiveQuote>();
  await Promise.all(
    assetIds.map(async (id) => {
      const asset = assets.get(id);
      if (!asset) return;
      try {
        const q = await getLiveQuoteForAsset(asset);
        if (q) quotes.set(id, q);
        else errors.push(`No live price for ${asset.symbol}.`);
      } catch {
        errors.push(`Live price unavailable for ${asset.symbol}.`);
      }
    }),
  );
  return { quotes, assets, errors };
}

function directionMatches(ticketDirection: "LONG" | "SHORT", rowDirection: string): boolean {
  return ticketDirection === "LONG" ? rowDirection === "long" : rowDirection === "short";
}

export async function buildBookMonitor(state: StoreState): Promise<BookMonitorData> {
  const tickets = sortTicketsNewestFirst(state.tickets ?? []);
  const active = tickets.filter((t) => t.status !== "CLOSED");
  const degraded: string[] = [];

  const activeAssetIds = Array.from(new Set(active.map((t) => t.assetId)));
  const { quotes, assets, errors } = await quotesForAssets(activeAssetIds);
  degraded.push(...errors);

  // Legacy tickets armed before lock prices were stored: backfill a real arm-time reference
  // from the last completed 1-hour close before createdAt (never forward-looking, never invented).
  const armCloses = new Map<string, ArmCloseLookup>();
  await Promise.all(
    tickets
      .filter((t) => t.lockedAtPrice == null)
      .map(async (t) => {
        const asset = assets.get(t.assetId);
        const ts = Date.parse(t.createdAt);
        if (!asset || !Number.isFinite(ts)) return;
        try {
          const hit = await getCloseAtTime(asset, ts);
          if (hit) armCloses.set(t.id, hit);
        } catch {
          // leave entry as unavailable
        }
      }),
  );

  let positionRows: OpenPositionRow[] = [];
  let positionsLoaded = false;
  let positionsTruncated = false;
  if (activeAssetIds.length > 0) {
    try {
      const res = await fetchOpenPositions(activeAssetIds, 200);
      if (res) {
        positionRows = res.data.results ?? [];
        positionsLoaded = true;
        positionsTruncated = Boolean(res.data.meta?.hasMore);
        if (positionsTruncated) {
          degraded.push("Open-position page hit the 200-row limit; holder counts are partial.");
        }
      }
    } catch (err) {
      degraded.push(`Open positions unavailable: ${describeCentaurError(err)}`);
    }
  }

  const positionSummaries = new Map<number, AssetPositionSummary>();
  if (positionsLoaded) {
    for (const assetId of activeAssetIds) {
      positionSummaries.set(assetId, summarizePositions(assetId, positionRows, positionsTruncated));
    }
  }

  const views: BookTicketView[] = tickets.map((ticket) => {
    const quote = quotes.get(ticket.assetId) ?? null;
    const livePrice = quote?.price ?? null;
    const backfill = armCloses.get(ticket.id) ?? null;
    const entryPriceAtLock = ticket.lockedAtPrice ?? backfill?.price ?? null;
    const entrySource =
      ticket.lockedAtPrice != null
        ? ticket.lockPriceSource === "live_quote_at_arm"
          ? "live quote at entry"
          : "entry snapshot"
        : backfill
          ? backfill.source
          : null;
    const returnSinceLockPct =
      ticket.status === "CLOSED"
        ? (ticket.exitReturnPct ??
          directionalReturnPct(ticket.direction, entryPriceAtLock, ticket.closedPrice ?? null))
        : directionalReturnPct(ticket.direction, entryPriceAtLock, livePrice);

    let positionsAsset: AssetPositionSummary | null = positionSummaries.get(ticket.assetId) ?? null;
    let stillInBackerIds: number[] = [];
    let exitedBackerIds: number[] = [];
    let initialHoldingStillIn: number | null = null;
    let initialHoldingStillInPct: number | null = null;

    if (positionsLoaded && ticket.status !== "CLOSED") {
      const initialIds = ticket.initialHoldingBackerIds ?? [];
      const openTraderIds = new Set(
        positionRows
          .filter((r) => r.assetId === ticket.assetId && directionMatches(ticket.direction, r.direction))
          .map((r) => r.traderId),
      );
      stillInBackerIds = initialIds.filter((id) => openTraderIds.has(id));
      exitedBackerIds = initialIds.filter((id) => !openTraderIds.has(id));
      initialHoldingStillIn = stillInBackerIds.length;
      initialHoldingStillInPct =
        initialIds.length > 0 ? Math.round((stillInBackerIds.length / initialIds.length) * 1000) / 10 : null;
    } else if (ticket.status === "CLOSED") {
      positionsAsset = null;
    }

    return {
      ticket,
      livePrice,
      priceSource: quote?.source ?? null,
      entryPriceAtLock,
      entrySource,
      returnSinceLockPct,
      positionsAsset,
      initialHoldingStillIn,
      initialHoldingStillInPct,
      stillInBackerIds,
      exitedBackerIds,
    };
  });

  const activeViews = views.filter((v) => v.ticket.status !== "CLOSED");
  const returns = activeViews
    .map((v) => v.returnSinceLockPct)
    .filter((n): n is number => typeof n === "number" && Number.isFinite(n));
  const avg = mean(returns);

  const alerts: CruxAlert[] = sortedAlerts(state, 10);
  const webhookEvents: WebhookEventLog[] = [...(state.webhookEvents ?? [])]
    .sort((a, b) => (a.receivedAt < b.receivedAt ? 1 : -1))
    .slice(0, 6);

  return {
    generatedAt: new Date().toISOString(),
    tickets: views,
    summary: {
      active: activeViews.length,
      armed: activeViews.filter((v) => v.ticket.status === "ARMED").length,
      warning: activeViews.filter((v) => v.ticket.status === "WARNING").length,
      triggered: activeViews.filter((v) => v.ticket.status === "KILL_SWITCH_TRIGGERED").length,
      closed: views.filter((v) => v.ticket.status === "CLOSED").length,
      avgReturnPct: avg === null ? null : Math.round(avg * 100) / 100,
      pricedTickets: returns.length,
      anyTriggered: activeViews.some((v) => v.ticket.status === "KILL_SWITCH_TRIGGERED"),
    },
    alerts,
    webhookEvents,
    degraded,
  };
}

export async function buildTrackRecord(state: StoreState): Promise<TrackRecordData> {
  const tickets: WatchbookTicket[] = sortTicketsNewestFirst(state.tickets ?? []);
  const assetIds = Array.from(new Set(tickets.map((t) => t.assetId)));
  const { quotes, assets, errors } = await quotesForAssets(assetIds);
  const degraded = [...errors];

  const armCloses = new Map<string, ArmCloseLookup>();
  await Promise.all(
    tickets
      .filter((t) => t.lockedAtPrice == null)
      .map(async (t) => {
        const asset = assets.get(t.assetId);
        const ts = Date.parse(t.createdAt);
        if (!asset || !Number.isFinite(ts)) return;
        try {
          const hit = await getCloseAtTime(asset, ts);
          if (hit) armCloses.set(t.id, hit);
        } catch {
          // leave entry as unavailable
        }
      }),
  );

  const rows: TrackRecordRow[] = tickets.map((ticket) => {
    const quote = quotes.get(ticket.assetId) ?? null;
    const isOpen = ticket.status !== "CLOSED";
    const backfill = armCloses.get(ticket.id) ?? null;
    const entryPrice = ticket.lockedAtPrice ?? backfill?.price ?? null;
    const entrySource =
      ticket.lockedAtPrice != null
        ? ticket.lockPriceSource === "live_quote_at_arm"
          ? "live quote at entry"
          : "entry snapshot"
        : backfill
          ? backfill.source
          : null;
    const exitPrice = !isOpen ? (ticket.closedPrice ?? null) : null;
    const livePrice = quote?.price ?? null;
    const returnPct = isOpen
      ? directionalReturnPct(ticket.direction, entryPrice, livePrice)
      : (ticket.exitReturnPct ?? directionalReturnPct(ticket.direction, entryPrice, exitPrice));
    const exitReturnPct = !isOpen
      ? (ticket.exitReturnPct ?? directionalReturnPct(ticket.direction, entryPrice, exitPrice))
      : null;
    return {
      ticketId: ticket.id,
      assetId: ticket.assetId,
      thesisId: ticket.thesisId,
      assetSymbol: ticket.assetSymbol,
      direction: ticket.direction,
      thesisTitle: ticket.thesisTitle,
      status: ticket.status,
      armedAt: ticket.createdAt,
      closedAt: ticket.closedAt,
      entryPrice,
      entrySource,
      currentPrice: isOpen ? livePrice : (exitPrice ?? livePrice),
      returnPct,
      exitPrice,
      exitReturnPct,
      priceSource: quote?.source ?? (ticket.lockedAtPrice != null ? "entry snapshot" : null),
      isOpen,
    };
  });

  const summary = summarizeTrackRows(rows);
  if (summary.firstArmedAt) {
    const sinceMs = Date.parse(summary.firstArmedAt);
    if (Number.isFinite(sinceMs)) {
      try {
        const btc = await getBtcReturnSince(sinceMs);
        summary.btcReturnSinceFirstArmPct = btc;
        if (btc === null) degraded.push("BTC benchmark unavailable right now.");
      } catch {
        degraded.push("BTC benchmark unavailable right now.");
      }
    }
  }

  return {
    generatedAt: new Date().toISOString(),
    rows,
    summary,
    degraded,
  };
}
