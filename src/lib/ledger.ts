// Ledger helpers — pure functions shared by routes, pages and tests.

import type {
  GateEvidenceSnapshot,
  LedgerActionType,
  LedgerStats,
  LedgerVerdict,
  MarketRegime,
  ProofLedgerEntry,
  RuleEvaluation,
  StoreState,
  WatchbookTicket,
} from "./types";

export function createLedgerEntry(params: {
  id: string;
  timestamp: string;
  actionType: LedgerActionType;
  verdict: LedgerVerdict;
  assetId: number;
  assetSymbol: string;
  direction: "LONG" | "SHORT";
  regime: MarketRegime;
  summary: string;
  thesisId: number | null;
  ticketId: string | null;
  evidenceSnapshot: GateEvidenceSnapshot;
  ruleResults?: RuleEvaluation[];
  triggeredReasons?: string[];
  overrideReason?: string | null;
  sourceUrls?: string[];
  centaurRequestId: string | null;
}): ProofLedgerEntry {
  return {
    id: params.id,
    timestamp: params.timestamp,
    actionType: params.actionType,
    assetId: params.assetId,
    assetSymbol: params.assetSymbol,
    direction: params.direction,
    regime: params.regime,
    verdict: params.verdict,
    summary: params.summary,
    thesisId: params.thesisId,
    ticketId: params.ticketId,
    evidenceSnapshot: params.evidenceSnapshot,
    ruleResults: params.ruleResults ?? [],
    triggeredReasons: params.triggeredReasons ?? [],
    overrideReason: params.overrideReason ?? null,
    sourceUrls: params.sourceUrls ?? [],
    centaurRequestId: params.centaurRequestId,
  };
}

/** Evidence snapshot derived from a stored ticket (for kill-switch / close ledger entries). */
export function ticketEvidenceSnapshot(ticket: WatchbookTicket): GateEvidenceSnapshot {
  return {
    winRatePct: ticket.leadWinRatePct,
    sampleSize: ticket.leadSampleSize,
    sharpeRatio: null,
    smartMoneyDirection: ticket.liveSmartDirection,
    crowdDirection: null,
    trapSide: null,
    entryDriftPct: ticket.entryDriftPctAtLock,
    wrongIfCount: ticket.wrongIf ? 1 : 0,
    backerCount: ticket.currentBackerCount,
    holdingCount: ticket.currentHoldingCount,
    wrongIf: ticket.wrongIf,
  };
}

export function computeLedgerStats(state: Pick<StoreState, "tickets" | "ledger">): LedgerStats {
  const count = (type: LedgerActionType) =>
    state.ledger.filter((entry) => entry.actionType === type).length;
  return {
    trapsBlocked: count("TRAP_BLOCKED"),
    ticketsArmed: state.tickets.length,
    overrides: count("CONTRARIAN_OVERRIDE"),
    killSwitchesFired: count("KILL_SWITCH_FIRED"),
    ticketsClosed: count("TICKET_CLOSED"),
    activeTickets: state.tickets.filter((t) => t.status !== "CLOSED").length,
    triggeredTickets: state.tickets.filter((t) => t.status === "KILL_SWITCH_TRIGGERED").length,
  };
}

export function sortTicketsNewestFirst(tickets: WatchbookTicket[]): WatchbookTicket[] {
  return [...tickets].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
}

export function sortLedgerNewestFirst(entries: ProofLedgerEntry[]): ProofLedgerEntry[] {
  return [...entries].sort((a, b) => (a.timestamp < b.timestamp ? 1 : -1));
}
