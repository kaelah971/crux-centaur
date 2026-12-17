import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";
import { appendAlert, buildAlert, notifyTelegram } from "@/lib/alerts";
import { directionalReturnPct } from "@/lib/book-engine";
import { describeCentaurError } from "@/lib/centaur";
import { applyKillSwitchEvaluation, evaluateKillSwitch } from "@/lib/crux-engine";
import { fmtMoney, fmtPct, truncate } from "@/lib/format";
import { fetchAssetsByIds, fetchSmartMoney, fetchThesisDetail } from "@/lib/hydrate";
import { jsonError } from "@/lib/http";
import { createLedgerEntry, ticketEvidenceSnapshot } from "@/lib/ledger";
import { getLiveQuoteForAsset } from "@/lib/market";
import { mutateState, readState } from "@/lib/store";
import type { CruxAlert, KillSwitchInput, WatchbookTicket } from "@/lib/types";

export const dynamic = "force-dynamic";

interface RouteParams {
  params: Promise<{ id: string }>;
}

function heldIdsFrom(
  backers: { traderId: number; holding: unknown }[] | null,
  fallback: number[],
): number[] {
  if (!backers) return fallback;
  return backers
    .filter((b) => b.holding != null)
    .map((b) => b.traderId)
    .sort((a, b) => a - b);
}

function liveThesisFromTicket(ticket: WatchbookTicket): KillSwitchInput | null {
  if (!ticket.liveThesisStatus && !ticket.liveEndReason) return null;
  return {
    thesisId: ticket.thesisId,
    status: ticket.liveThesisStatus ?? "active",
    importance: ticket.initialImportance,
    backerCount: ticket.currentBackerCount,
    end: ticket.liveEndReason ? { reason: ticket.liveEndReason, at: null } : null,
  };
}

export async function POST(req: NextRequest, ctx: RouteParams) {
  const { id } = await ctx.params;
  let body: Record<string, unknown> = {};
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    body = {};
  }
  const action = typeof body.action === "string" ? body.action : "sync";
  if (!["sync", "close", "manual_wrong_if"].includes(action)) {
    return jsonError(400, "INVALID_ACTION", "action must be 'sync', 'close' or 'manual_wrong_if'.");
  }

  let existing: WatchbookTicket | undefined;
  try {
    const state = await readState();
    existing = state.tickets.find((t) => t.id === id);
  } catch (err) {
    return jsonError(500, "STORE_READ_FAILED", err instanceof Error ? err.message : "Could not read store.");
  }
  if (!existing) return jsonError(404, "TICKET_NOT_FOUND", "No paper position with that id.");
  if (existing.status === "CLOSED" && action !== "close") {
    return jsonError(409, "TICKET_CLOSED", "This position is closed. Open a new paper position from the Terminal.");
  }

  const now = new Date().toISOString();

  /* ------------------------------- close -------------------------------- */
  if (action === "close") {
    if (existing.status === "CLOSED") {
      return Response.json({ ok: true, action: "close", ticket: existing, entry: null });
    }
    const note = typeof body.note === "string" ? body.note.trim().slice(0, 240) : "";
    // Snapshot a live exit price for the paper track record (best effort; never blocks closing).
    let closedPrice: number | null = null;
    let exitReturnPct: number | null = null;
    try {
      const assets = await fetchAssetsByIds([existing.assetId]);
      const asset = assets.get(existing.assetId);
      if (asset) {
        const quote = await getLiveQuoteForAsset(asset);
        if (quote) {
          closedPrice = quote.price;
          exitReturnPct = directionalReturnPct(existing.direction, existing.lockedAtPrice, quote.price);
        }
      }
    } catch {
      // Price snapshot is optional; the close still logs.
    }
    const updated: WatchbookTicket = {
      ...existing,
      status: "CLOSED",
      closedAt: now,
      closeNote: note || null,
      closedPrice,
      exitReturnPct,
      updatedAt: now,
    };
    const entry = createLedgerEntry({
      id: randomUUID(),
      timestamp: now,
      actionType: "TICKET_CLOSED",
      verdict: "CLOSED",
      assetId: existing.assetId,
      assetSymbol: existing.assetSymbol,
      direction: existing.direction,
      regime: existing.regimeAtLock,
      summary: `Closed ${existing.direction} ${existing.assetSymbol} paper position${
        note ? ` — ${truncate(note, 140)}` : ""
      }.`,
      thesisId: existing.thesisId,
      ticketId: existing.id,
      evidenceSnapshot: ticketEvidenceSnapshot(updated),
      ruleResults: [],
      triggeredReasons: existing.triggeredReasons,
      overrideReason: existing.overrideReason,
      sourceUrls: existing.sourceUrls,
      centaurRequestId: null,
    });
    const alert = buildAlert({
      kind: "TICKET_CLOSED",
      ticketId: existing.id,
      assetSymbol: existing.assetSymbol,
      title: `Paper position closed: ${existing.direction} ${existing.assetSymbol}`,
      body:
        exitReturnPct != null
          ? `Exit snapshot ${fmtMoney(closedPrice)} · ${fmtPct(exitReturnPct)} since entry (paper). ${
              note ? `Note: ${truncate(note, 120)}` : ""
            }`
          : `Closed and logged to the decision log.${note ? ` Note: ${truncate(note, 120)}` : ""}`,
      createdAt: now,
    });
    await mutateState((state) => {
      const t = state.tickets.find((x) => x.id === id);
      if (t) Object.assign(t, updated);
      state.ledger.push(entry);
      appendAlert(state, alert);
    });
    notifyTelegram(alert);
    return Response.json({ ok: true, action: "close", ticket: updated, entry, alert });
  }

  /* --------------------------- manual wrong-if -------------------------- */
  if (action === "manual_wrong_if") {
    const evaluation = evaluateKillSwitch({
      ticket: existing,
      live: {
        thesis: liveThesisFromTicket(existing),
        backers: null,
        smartDirection: existing.liveSmartDirection,
        manualWrongIf: true,
      },
      now,
    });
    const updated = applyKillSwitchEvaluation(existing, evaluation);
    const entry = evaluation.shouldFireAlert
      ? createLedgerEntry({
          id: randomUUID(),
          timestamp: now,
          actionType: "KILL_SWITCH_FIRED",
          verdict: "TRIGGERED",
          assetId: existing.assetId,
          assetSymbol: existing.assetSymbol,
          direction: existing.direction,
          regime: existing.regimeAtLock,
          summary: `Exit triggered on ${existing.direction} ${existing.assetSymbol} — invalidation confirmed by user: "${truncate(
            existing.wrongIf,
            140,
          )}"`,
          thesisId: existing.thesisId,
          ticketId: existing.id,
          evidenceSnapshot: ticketEvidenceSnapshot(updated),
          ruleResults: [],
          triggeredReasons: evaluation.triggeredReasons,
          overrideReason: existing.overrideReason,
          sourceUrls: existing.sourceUrls,
          centaurRequestId: null,
        })
      : null;
    const alert: CruxAlert | null = entry
      ? buildAlert({
          kind: "KILL_SWITCH_FIRED",
          ticketId: existing.id,
          assetSymbol: existing.assetSymbol,
          title: `Exit triggered: ${existing.direction} ${existing.assetSymbol}`,
          body: `Invalidation confirmed by you: "${truncate(existing.wrongIf, 180)}" — review the paper position.`,
          createdAt: now,
        })
      : null;
    await mutateState((state) => {
      const t = state.tickets.find((x) => x.id === id);
      if (t) Object.assign(t, updated);
      if (entry) state.ledger.push(entry);
      if (alert) appendAlert(state, alert);
    });
    if (alert) notifyTelegram(alert);
    return Response.json({ ok: true, action: "manual_wrong_if", ticket: updated, evaluation, entry, alert });
  }

  /* -------------------------------- sync -------------------------------- */
  let detailRes;
  let smartRows: { assetId: number; smart?: { direction?: string } }[] = [];
  try {
    detailRes = await fetchThesisDetail(existing.thesisId);
  } catch (err) {
    return jsonError(502, "CENTAUR_ERROR", describeCentaurError(err));
  }
  try {
    const sm = await fetchSmartMoney();
    smartRows = sm.data.results ?? [];
  } catch {
    smartRows = [];
  }
  const d = detailRes.data;
  const liveThesis: KillSwitchInput | null = d.thesis
    ? {
        thesisId: d.thesisId ?? d.thesis.id,
        status: d.thesis.status,
        importance: d.thesis.importance,
        backerCount: d.thesis.backerCount,
        end: d.thesis.end ?? null,
        mergedIntoThesisId: d.thesisId !== existing.thesisId ? d.thesisId : null,
      }
    : null;
  const backers = d.backers?.items ?? null;
  const smartRow = smartRows.find((r) => r.assetId === existing.assetId) ?? null;
  const liveSmartDirection = smartRow?.smart?.direction ?? null;
  const nextHoldingIds = heldIdsFrom(backers, existing.currentHoldingBackerIds);

  const evaluation = evaluateKillSwitch({
    ticket: existing,
    live: { thesis: liveThesis, backers, smartDirection: liveSmartDirection },
    now,
  });
  const updated = applyKillSwitchEvaluation(existing, evaluation, {
    liveSmartDirection,
    currentHoldingBackerIds: nextHoldingIds,
  });
  const entry = evaluation.shouldFireAlert
    ? createLedgerEntry({
        id: randomUUID(),
        timestamp: now,
        actionType: "KILL_SWITCH_FIRED",
        verdict: "TRIGGERED",
        assetId: existing.assetId,
        assetSymbol: existing.assetSymbol,
        direction: existing.direction,
        regime: existing.regimeAtLock,
        summary: `Exit triggered on ${existing.direction} ${existing.assetSymbol} — ${evaluation.triggeredReasons.join(
          " | ",
        )}`,
        thesisId: existing.thesisId,
        ticketId: existing.id,
        evidenceSnapshot: ticketEvidenceSnapshot(updated),
        ruleResults: [],
        triggeredReasons: evaluation.triggeredReasons,
        overrideReason: existing.overrideReason,
        sourceUrls: existing.sourceUrls,
        centaurRequestId: detailRes.requestId,
      })
    : null;

  let alert: CruxAlert | null = null;
  if (entry) {
    alert = buildAlert({
      kind: "KILL_SWITCH_FIRED",
      ticketId: existing.id,
      assetSymbol: existing.assetSymbol,
      title: `Exit triggered: ${existing.direction} ${existing.assetSymbol}`,
      body: evaluation.triggeredReasons.join(" | ").slice(0, 520) || "Centaur data met your invalidation rule.",
      createdAt: now,
    });
  } else if (updated.status === "WARNING" && existing.status !== "WARNING") {
    alert = buildAlert({
      kind: "WARNING",
      ticketId: existing.id,
      assetSymbol: existing.assetSymbol,
      title: `Review flag: ${existing.direction} ${existing.assetSymbol}`,
      body: evaluation.warnings.join(" | ").slice(0, 520) || "Early backer attrition since entry.",
      createdAt: now,
    });
  }

  try {
    await mutateState((state) => {
      const t = state.tickets.find((x) => x.id === id);
      if (t) Object.assign(t, updated);
      if (entry) state.ledger.push(entry);
      if (alert) appendAlert(state, alert);
    });
  } catch (err) {
    return jsonError(500, "STORE_WRITE_FAILED", err instanceof Error ? err.message : "Could not write store.");
  }
  if (alert) notifyTelegram(alert);

  return Response.json({
    ok: true,
    action: "sync",
    ticket: updated,
    evaluation,
    entry,
    alert,
    requestId: detailRes.requestId,
  });
}
