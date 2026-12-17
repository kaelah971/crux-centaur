import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";
import { appendAlert, buildAlert, notifyTelegramAll } from "@/lib/alerts";
import { applyKillSwitchEvaluation, evaluateKillSwitch } from "@/lib/crux-engine";
import { truncate } from "@/lib/format";
import { jsonError } from "@/lib/http";
import { createLedgerEntry, ticketEvidenceSnapshot } from "@/lib/ledger";
import { mutateState } from "@/lib/store";
import type { CruxAlert } from "@/lib/types";
import { verifyCentaurSignature } from "@/lib/webhook-signature";

export const dynamic = "force-dynamic";

/**
 * Inbound Centaur v2 webhook receiver.
 * Verifies Centaur-Signature on the raw body, logs the event, and auto-fires matching
 * kill-switch tickets on `thesis.ended`. Requires CENTAUR_WEBHOOK_SECRET (whsec_...).
 */
export async function POST(req: NextRequest) {
  const rawBody = await req.text();
  const secrets = (process.env.CENTAUR_WEBHOOK_SECRET ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (secrets.length === 0) {
    return jsonError(
      503,
      "WEBHOOK_NOT_CONFIGURED",
      "CENTAUR_WEBHOOK_SECRET is not configured on this deployment.",
    );
  }
  const signatureHeader = req.headers.get("centaur-signature");
  const valid = verifyCentaurSignature({ header: signatureHeader, rawBody, secrets });
  if (!valid) {
    return jsonError(401, "INVALID_SIGNATURE", "Missing, stale or invalid Centaur-Signature.");
  }

  let envelope: Record<string, unknown>;
  try {
    envelope = JSON.parse(rawBody) as Record<string, unknown>;
  } catch {
    return jsonError(400, "INVALID_JSON", "Webhook body must be valid JSON.");
  }
  const id = typeof envelope.id === "string" ? envelope.id : null;
  const type = typeof envelope.type === "string" ? envelope.type : null;
  if (!id || !type) return jsonError(400, "INVALID_ENVELOPE", "Envelope needs id and type.");

  const data = (envelope.data && typeof envelope.data === "object" ? envelope.data : {}) as Record<
    string,
    unknown
  >;
  const occurredAt = typeof envelope.occurredAt === "string" ? envelope.occurredAt : null;
  const sequence = typeof envelope.sequence === "number" ? envelope.sequence : null;
  const test = envelope.test === true;
  const now = new Date().toISOString();

  let summary = type;
  let fired = 0;
  const alertsOut: CruxAlert[] = [];

  if (type === "thesis.ended" && typeof data.id === "number") {
    const endRaw = (data.end && typeof data.end === "object" ? data.end : {}) as Record<string, unknown>;
    const endReason = typeof endRaw.reason === "string" ? endRaw.reason : "ended";
    summary = `thesis.ended #${data.id} (${endReason})`;

    try {
      fired = await mutateState((state) => {
        let count = 0;
        let matchedOpen = 0;
        for (const ticket of state.tickets) {
          if (ticket.thesisId !== data.id) continue;
          if (ticket.status === "CLOSED") continue;
          matchedOpen += 1;
          const evaluation = evaluateKillSwitch({
            ticket,
            live: {
              thesis: {
                thesisId: data.id as number,
                status: "ended",
                importance: typeof data.importance === "number" ? data.importance : 0,
                backerCount:
                  typeof data.backerCount === "number"
                    ? data.backerCount
                    : ticket.currentBackerCount,
                end: {
                  reason: endReason,
                  at: typeof endRaw.at === "string" ? endRaw.at : null,
                },
              },
              backers: null,
              smartDirection: null,
            },
            now,
          });
          const updated = applyKillSwitchEvaluation(ticket, evaluation);
          Object.assign(ticket, updated);
          if (evaluation.shouldFireAlert) {
            count += 1;
            state.ledger.push(
              createLedgerEntry({
                id: randomUUID(),
                timestamp: now,
                actionType: "KILL_SWITCH_FIRED",
                verdict: "TRIGGERED",
                assetId: ticket.assetId,
                assetSymbol: ticket.assetSymbol,
                direction: ticket.direction,
                regime: ticket.regimeAtLock,
                summary: `Webhook thesis.ended triggered an exit on ${ticket.direction} ${ticket.assetSymbol} (${truncate(
                  ticket.thesisTitle,
                  90,
                )}).`,
                thesisId: ticket.thesisId,
                ticketId: ticket.id,
                evidenceSnapshot: ticketEvidenceSnapshot(ticket),
                ruleResults: [],
                triggeredReasons: evaluation.triggeredReasons,
                overrideReason: ticket.overrideReason,
                sourceUrls: ticket.sourceUrls,
                centaurRequestId: id,
              }),
            );
            const alert = buildAlert({
              kind: "KILL_SWITCH_FIRED",
              ticketId: ticket.id,
              assetSymbol: ticket.assetSymbol,
              title: `Exit triggered via webhook: ${ticket.direction} ${ticket.assetSymbol}`,
              body: `Signed thesis.ended #${data.id} (${endReason}) arrived from Centaur — ${evaluation.triggeredReasons.join(
                " | ",
              )}`.slice(0, 560),
              createdAt: now,
            });
            appendAlert(state, alert);
            alertsOut.push(alert);
          }
        }
        const endAlert = buildAlert({
          kind: "THESIS_ENDED",
          assetSymbol: typeof data.symbol === "string" ? data.symbol : null,
          title: `Thesis ended: #${data.id} (${endReason})`,
          body: `Signed Centaur webhook thesis.ended received${
            matchedOpen > 0 ? ` · checked ${matchedOpen} open paper position${matchedOpen === 1 ? "" : "s"}` : " · no open paper position on this thesis"
          }. ${typeof data.title === "string" ? truncate(data.title, 140) : ""}`.trim(),
          createdAt: now,
        });
        endAlert.id = `alert_thesis_ended_${id}`;
        appendAlert(state, endAlert);
        alertsOut.push(endAlert);
        return count;
      });
    } catch (err) {
      return jsonError(500, "STORE_WRITE_FAILED", err instanceof Error ? err.message : "Store error");
    }
    notifyTelegramAll(alertsOut);
  }

  try {
    await mutateState((state) => {
      if (!state.webhookEvents.some((ev) => ev.id === id)) {
        state.webhookEvents.unshift({
          id,
          type,
          occurredAt,
          sequence,
          receivedAt: now,
          summary,
          test,
        });
        state.webhookEvents = state.webhookEvents.slice(0, 50);
      }
    });
  } catch {
    // Event processing already succeeded; logging failure should not cause a retry storm.
  }

  return Response.json({ received: true, id, type, fired });
}
