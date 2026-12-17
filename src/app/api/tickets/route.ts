import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";
import { describeCentaurError } from "@/lib/centaur";
import { appendAlert, buildAlert, notifyTelegram } from "@/lib/alerts";
import { buildWatchbookTicket } from "@/lib/crux-engine";
import { truncate } from "@/lib/format";
import { getLiveQuoteForAsset } from "@/lib/market";
import { buildInspectBundle } from "@/lib/hydrate";
import { jsonError } from "@/lib/http";
import { computeLedgerStats, createLedgerEntry, sortTicketsNewestFirst } from "@/lib/ledger";
import { evaluatePolicyGate, sanitizePolicy } from "@/lib/policy-engine";
import { mutateState, readState } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const state = await readState();
    return Response.json({
      tickets: sortTicketsNewestFirst(state.tickets),
      stats: computeLedgerStats(state),
    });
  } catch (err) {
    return jsonError(500, "STORE_READ_FAILED", err instanceof Error ? err.message : "Could not read store.");
  }
}

export async function POST(req: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return jsonError(400, "INVALID_JSON", "Request body must be valid JSON.");
  }

  const intent = body.intent === "refuse" ? "refuse" : body.intent === "arm" ? "arm" : null;
  if (!intent) {
    return jsonError(400, "INVALID_INTENT", "intent must be 'arm' or 'refuse'.");
  }
  const assetId = Number(body.assetId);
  const thesisId = Number(body.thesisId);
  if (!Number.isInteger(assetId) || assetId <= 0 || !Number.isInteger(thesisId) || thesisId <= 0) {
    return jsonError(400, "INVALID_TARGET", "assetId and thesisId must be positive integers.");
  }
  const policy = sanitizePolicy(body.policy);
  const overrideReason =
    typeof body.overrideReason === "string" ? body.overrideReason.trim().slice(0, 600) : "";

  // One open paper ticket per thesis: arming the same thesis twice just duplicates the monitor.
  if (intent === "arm") {
    try {
      const pre = await readState();
      const open = pre.tickets.find((t) => t.thesisId === thesisId && t.status !== "CLOSED");
      if (open) {
        return Response.json(
          {
            ok: false,
            error: {
              code: "ALREADY_ARMED",
              message: `Already open — ${open.direction} ${open.assetSymbol} (position ${open.id.slice(0, 8)}…) is tracking in your paper portfolio. Sync or close that position instead of opening a second copy.`,
            },
            ticketId: open.id,
          },
          { status: 409 },
        );
      }
    } catch {
      // Pre-check is best effort; the atomic check inside mutateState still guards the write.
    }
  }

  let bundle;
  try {
    bundle = await buildInspectBundle(assetId, thesisId);
  } catch (err) {
    return jsonError(502, "CENTAUR_ERROR", describeCentaurError(err));
  }

  const evidence = bundle.evidence;
  const detail = bundle.selectedThesis?.detail ?? null;
  if (!evidence || !detail || !bundle.selectedThesis) {
    return jsonError(
      422,
      "NO_EVIDENCE",
      "No live structured thesis with backers is available for this setup.",
    );
  }
  if (
    evidence.thesis.id !== thesisId ||
    (evidence.thesis.assetId != null && evidence.thesis.assetId !== assetId)
  ) {
    return jsonError(409, "THESIS_MISMATCH", "The thesis does not belong to the selected asset.");
  }

  const gate = evaluatePolicyGate({ evidence, policy });
  const now = new Date().toISOString();
  const direction: "LONG" | "SHORT" = evidence.thesis.side === "short" ? "SHORT" : "LONG";
  const requestId =
    bundle.requestIds.thesisDetail ??
    bundle.requestIds.assetTheses ??
    bundle.requestIds.signals ??
    null;
  const sourceUrls = (detail.contextNote?.citations ?? [])
    .map((c) => c.url)
    .filter((u): u is string => typeof u === "string" && u.startsWith("http"))
    .slice(0, 3);
  const snapshot = { ...gate.evidenceSnapshot, holdingCount: bundle.holdingCount };
  const wrongIf = evidence.thesis.wrongIf?.trim() ?? "";
  const baseEntry = {
    assetId: evidence.asset.id,
    assetSymbol: evidence.asset.symbol,
    direction,
    regime: evidence.regime.regime,
    thesisId,
    evidenceSnapshot: snapshot,
    ruleResults: gate.evaluations,
    sourceUrls,
    centaurRequestId: requestId,
  };

  const blockedSummary = (prefix: string) =>
    `${prefix} ${direction} ${evidence.asset.symbol} — ${gate.blockers.length} blocker${
      gate.blockers.length === 1 ? "" : "s"
    }: ${gate.blockers.map((b) => b.ruleId).join(", ")}.`;

  try {
    if (intent === "refuse") {
      if (gate.verdict !== "BLOCKED") {
        return jsonError(
          409,
          "NOT_BLOCKED",
          "This setup passes your guardrails — open a paper position instead of logging a refusal.",
        );
      }
      const entry = createLedgerEntry({
        id: randomUUID(),
        timestamp: now,
        actionType: "TRAP_BLOCKED",
        verdict: "BLOCKED",
        summary: blockedSummary("Refused"),
        ticketId: null,
        ...baseEntry,
      });
      await mutateState((state) => {
        state.ledger.push(entry);
      });
      return Response.json({ ok: true, action: "refused", gate, entry }, { status: 201 });
    }

    // intent === "arm"
    const overridden = gate.verdict === "BLOCKED";
    if (overridden && overrideReason.length < 12) {
      const entry = createLedgerEntry({
        id: randomUUID(),
        timestamp: now,
        actionType: "TRAP_BLOCKED",
        verdict: "BLOCKED",
        summary: blockedSummary("Blocked entry on"),
        ticketId: null,
        ...baseEntry,
      });
      await mutateState((state) => {
        state.ledger.push(entry);
      });
      return Response.json(
        {
          ok: false,
          error: {
            code: "BLOCKED_BY_GUARDRAILS",
            message:
              "Blocked by guardrails. Log the refusal or supply an override reason of at least 12 characters.",
          },
          gate,
          entry,
        },
        { status: 422 },
      );
    }

    const ticket = buildWatchbookTicket({
      id: randomUUID(),
      evidence,
      detail,
      gate,
      policy,
      overrideReason: overridden ? overrideReason : null,
      centaurRequestId: requestId,
      sourceUrls,
      leadBackerProfileUrl: bundle.backers[0]?.profileUrl ?? null,
      now,
    });
    if (ticket.lockedAtPrice != null) {
      ticket.lockPriceSource = "signal_snapshot";
    } else {
      // No signal entry reference for this asset: snap the real live quote at arm time.
      try {
        const quote = await getLiveQuoteForAsset(evidence.asset);
        if (quote) {
          ticket.lockedAtPrice = quote.price;
          ticket.lockPriceSource = "live_quote_at_arm";
        }
      } catch {
        // Paper tracking still works; the mark will show "—" until a reference exists.
      }
    }
    const entry = createLedgerEntry({
      id: randomUUID(),
      timestamp: now,
      actionType: overridden ? "CONTRARIAN_OVERRIDE" : "TICKET_APPROVED",
      verdict: "APPROVED",
      summary: overridden
        ? `Overrode ${gate.blockers.length} blocker(s) to open a ${direction} ${evidence.asset.symbol} paper position: ${gate.blockers
            .map((b) => b.ruleId)
            .join(", ")}. Reason: "${truncate(overrideReason, 140)}"`
        : `Opened paper position on ${direction} ${evidence.asset.symbol} — ${evidence.thesis.title}. Invalidation rule: "${truncate(
            wrongIf,
            140,
          )}"`,
      ticketId: ticket.id,
      ...baseEntry,
      overrideReason: overridden ? overrideReason : null,
    });
    const alert = buildAlert({
      kind: "TICKET_ARMED",
      ticketId: ticket.id,
      assetSymbol: evidence.asset.symbol,
      title: `Paper position opened: ${direction} ${evidence.asset.symbol}`,
      body: `Tracking the thesis against its invalidation rule: "${truncate(wrongIf || ticket.wrongIf, 160)}". ${
        ticket.initialHoldingCount
      } of ${ticket.initialBackerCount} backers held at entry · ${ticket.initialBackerCount} backers recorded.`,
      createdAt: now,
    });
    let duplicate: { id: string; direction: string; assetSymbol: string } | null = null;
    await mutateState((state) => {
      const existing = state.tickets.find((t) => t.thesisId === thesisId && t.status !== "CLOSED");
      if (existing) {
        duplicate = { id: existing.id, direction: existing.direction, assetSymbol: existing.assetSymbol };
        return;
      }
      state.tickets.push(ticket);
      state.ledger.push(entry);
      appendAlert(state, alert);
    });
    const dup = duplicate as { id: string; direction: string; assetSymbol: string } | null;
    if (dup) {
      return Response.json(
        {
          ok: false,
          error: {
            code: "ALREADY_ARMED",
            message: `Already open — ${dup.direction} ${dup.assetSymbol} (position ${dup.id.slice(0, 8)}…) is tracking in your paper portfolio. Sync or close that position instead of opening a second copy.`,
          },
          ticketId: dup.id,
        },
        { status: 409 },
      );
    }
    notifyTelegram(alert);
    return Response.json({ ok: true, action: "armed", ticket, entry, gate, alert }, { status: 201 });
  } catch (err) {
    return jsonError(
      500,
      "STORE_WRITE_FAILED",
      err instanceof Error ? err.message : "Could not write to the store.",
    );
  }
}
