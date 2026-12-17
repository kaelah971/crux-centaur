// Pure, deterministic CRUX engines. Zero network, React or Next.js dependencies so
// every decision can be unit-tested and previewed in the browser.
//
// Data shapes follow the live Centaur API v2 (see src/lib/types.ts).

import type {
  AssetSignals,
  CrowdFadeRow,
  EarlyOpportunityRow,
  EntryReference,
  GateEvidence,
  GateEvidenceSnapshot,
  GuardrailPolicy,
  KillSwitchEvaluation,
  KillSwitchLiveInput,
  KillSwitchStatus,
  MarketRegime,
  PolicyGateResult,
  RegimeClassification,
  RegimeFlags,
  Side,
  SmartMoneyRow,
  SpecialistIdeaRow,
  ThesisBacker,
  ThesisDetailData,
  ThesisSummary,
  TrendingRow,
  WatchbookTicket,
} from "./types";
import { fmtPct, signed, sideUpper, truncate } from "./format";

export const REGIME_META: Record<
  MarketRegime,
  { label: string; short: string; description: string }
> = {
  EXIT_LIQUIDITY_TRAP: {
    label: "Crowded trade",
    short: "Crowded",
    description:
      "The crowd is already positioned on one side, or leaders lean against it. Entering the crowded side risks becoming exit liquidity.",
  },
  STEALTH_ALPHA: {
    label: "Stealth Alpha",
    short: "Stealth",
    description:
      "Lightly held setups flagged by Early Opportunities or specialist clusters before the crowd moves in.",
  },
  CROWDED_MOMENTUM: {
    label: "Crowded Momentum",
    short: "Momentum",
    description:
      "Net positioning is accelerating. Momentum is building — demand tight drift and a written invalidation rule.",
  },
  NEUTRAL_DISCOVERY: {
    label: "Neutral Discovery",
    short: "Neutral",
    description: "No crowding or divergence flag from Centaur's signal views.",
  },
};

export const REGIME_ORDER: Record<MarketRegime, number> = {
  EXIT_LIQUIDITY_TRAP: 0,
  STEALTH_ALPHA: 1,
  CROWDED_MOMENTUM: 2,
  NEUTRAL_DISCOVERY: 3,
};

function normSide(value: string | null | undefined): Side | null {
  return value === "long" || value === "short" ? value : null;
}

function isPrice(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value > 0;
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

/* ------------------------------------------------------------------ */
/* Regime classifier                                                   */
/* ------------------------------------------------------------------ */

export function classifyMarketRegime(input: {
  assetId: number;
  symbol: string;
  name?: string;
  signals: AssetSignals;
}): RegimeClassification {
  const { signals } = input;
  const symbol = (input.symbol || `#${input.assetId}`).toUpperCase();
  const name = input.name || symbol;
  const cf: CrowdFadeRow | undefined = signals.crowdFade;
  const sm: SmartMoneyRow | undefined = signals.smartMoney;
  const eo: EarlyOpportunityRow | undefined = signals.earlyOpportunity;
  const si: SpecialistIdeaRow | undefined = signals.specialistIdea;
  const tr: TrendingRow | undefined = signals.trending;

  const smartDirection = sm?.smart?.direction ?? null;
  const crowdDirection = sm?.crowd?.direction ?? cf?.direction ?? null;
  const smartMoneyDivergence = Boolean(
    sm && smartDirection && crowdDirection && smartDirection !== crowdDirection,
  );

  const flags: RegimeFlags = {
    crowdFade: Boolean(cf),
    smartMoneyDivergence,
    earlyOpportunity: Boolean(eo),
    specialistIdea: Boolean(si),
    trending: Boolean(tr),
  };

  const trapSide: Side | null = cf
    ? normSide(cf.direction)
    : smartMoneyDivergence
      ? normSide(sm?.crowd?.direction)
      : null;

  const base = {
    assetId: input.assetId,
    symbol,
    name,
    flags,
    trapSide,
    smartDirection,
    crowdDirection,
  };

  const extraFlags: string[] = [];
  if (eo) extraFlags.push("early opportunity");
  if (si) extraFlags.push("specialist cluster");
  if (tr) extraFlags.push("trending");

  // 1) Exit-Liquidity Trap: Crowd Fade membership, or leaders leaning against the crowd.
  if (cf || smartMoneyDivergence) {
    let headline: string;
    let subline: string;
    if (cf && sm && smartMoneyDivergence) {
      headline = `Crowd crowded ${cf.direction}: ${cf.traderCount} traders, net ${signed(cf.net, 0)}. Fade leans ${cf.fadeDirection}.`;
      subline = `Leaders lean ${sm.smart.direction} (${sm.smart.longs}L/${sm.smart.shorts}S of ${sm.smart.eligibleCount}) vs crowd ${sm.crowd.longs}L/${sm.crowd.shorts}S of ${sm.crowd.eligibleCount}. · Gap ${sm.gap.toFixed(2)} pts.`;
    } else if (cf) {
      headline = `Crowd crowded ${cf.direction}: ${cf.traderCount} traders, net ${signed(cf.net, 0)}. Fade leans ${cf.fadeDirection}.`;
      subline = `Late ${cf.direction} entries risk becoming exit liquidity.${extraFlags.length ? ` Also flagged: ${extraFlags.join(", ")}.` : ""}`;
    } else if (sm) {
      headline = `Leaders lean ${sm.smart.direction} (${sm.smart.longs} long / ${sm.smart.shorts} short of ${sm.smart.eligibleCount}) while the crowd leans ${sm.crowd.direction} (${sm.crowd.longs} long / ${sm.crowd.shorts} short of ${sm.crowd.eligibleCount}).`;
      subline = `Net gap ${sm.gap.toFixed(2)} pts · leaders' open return ${fmtPct(sm.smart.openReturnPercent)} vs crowd ${fmtPct(sm.crowd.openReturnPercent)}.`;
    } else {
      headline = "Crowd and leadership positioning diverge.";
      subline = "Late entries risk becoming exit liquidity.";
    }
    const strength = (cf ? Math.abs(cf.net) : 0) + (sm && smartMoneyDivergence ? sm.gap * 10 : 0);
    return {
      ...base,
      regime: "EXIT_LIQUIDITY_TRAP",
      label: REGIME_META.EXIT_LIQUIDITY_TRAP.label,
      headline,
      subline,
      strength: round1(strength),
    };
  }

  // 2) Stealth Alpha: Early Opportunities or specialist clusters (before the crowd).
  if (eo || si) {
    const specText = si
      ? si.specialists
          .map((s) => `${s.winRatePercent.toFixed(0)}% over ${s.evaluatedCount}`)
          .join(", ")
      : "";
    let headline: string;
    if (eo && si) {
      headline = `${eo.traderCount} early traders ${eo.direction} (${fmtPct(eo.movementPercent)} move) · ${si.specialists.length} specialists ${si.direction} (${specText}).`;
    } else if (eo) {
      headline = `Early opportunity: ${eo.traderCount} traders ${eo.direction}, ${fmtPct(eo.movementPercent)} move, open return ${fmtPct(eo.openReturnPercent)}.`;
    } else {
      headline = `Specialist cluster: ${si!.specialists.length} specialists ${si!.direction} (${specText}) — ${si!.traderCount} holders.`;
    }
    const avgSpecWr = si
      ? si.specialists.reduce((acc, s) => acc + s.winRatePercent, 0) / Math.max(si.specialists.length, 1)
      : 0;
    const strength = eo ? Math.abs(eo.movementPercent ?? 0) + avgSpecWr / 10 : avgSpecWr;
    return {
      ...base,
      regime: "STEALTH_ALPHA",
      label: REGIME_META.STEALTH_ALPHA.label,
      headline,
      subline: "Lightly held — enforce entry drift and a written invalidation rule before entry.",
      strength: round1(strength),
    };
  }

  // 3) Crowded Momentum: fast-rising net positioning from the Trending view.
  if (tr) {
    return {
      ...base,
      regime: "CROWDED_MOMENTUM",
      label: REGIME_META.CROWDED_MOMENTUM.label,
      headline: `Net ${tr.direction} positioning accelerating: ${tr.countBefore} → ${tr.traderCount} traders, net delta ${signed(tr.delta, 0)}.`,
      subline: `Crowd building — demand a written invalidation rule and tight entry drift. Open return ${fmtPct(tr.openReturnPercent)}.`,
      strength: round1(Math.abs(tr.delta)),
    };
  }

  return {
    ...base,
    regime: "NEUTRAL_DISCOVERY",
    label: REGIME_META.NEUTRAL_DISCOVERY.label,
    headline: "No crowding or divergence flag from Centaur's signal views.",
    subline: "Standard guardrails apply.",
    strength: 0,
  };
}

/* ------------------------------------------------------------------ */
/* Entry reference & drift                                             */
/* ------------------------------------------------------------------ */

export function pickEntryReference(signals: AssetSignals): EntryReference | null {
  const cf = signals.crowdFade;
  if (cf && isPrice(cf.averageEntry) && isPrice(cf.currentPrice)) {
    return {
      averageEntry: cf.averageEntry,
      currentPrice: cf.currentPrice,
      source: "Crowd Fade avg open entry",
      asOf: cf.currentQuoteAt ?? null,
    };
  }
  const eo = signals.earlyOpportunity;
  if (eo && isPrice(eo.averageEntry) && isPrice(eo.currentPrice)) {
    return {
      averageEntry: eo.averageEntry,
      currentPrice: eo.currentPrice,
      source: "Early Opportunities avg open entry",
      asOf: eo.currentQuoteAt ?? null,
    };
  }
  const si = signals.specialistIdea;
  if (si && isPrice(si.averageEntry) && isPrice(si.currentPrice)) {
    return {
      averageEntry: si.averageEntry,
      currentPrice: si.currentPrice,
      source: "Specialist Ideas avg open entry",
      asOf: si.currentQuoteAt ?? null,
    };
  }
  const tr = signals.trending;
  if (tr && isPrice(tr.averageEntry) && isPrice(tr.currentPrice)) {
    return {
      averageEntry: tr.averageEntry,
      currentPrice: tr.currentPrice,
      source: "Trending avg open entry",
      asOf: tr.currentQuoteAt ?? null,
    };
  }
  const sm = signals.smartMoney;
  if (sm) {
    if (isPrice(sm.smart.averageEntry) && isPrice(sm.smart.currentPrice)) {
      return {
        averageEntry: sm.smart.averageEntry,
        currentPrice: sm.smart.currentPrice,
        source: "Leaders avg open entry",
        asOf: sm.smart.currentQuoteAt ?? null,
      };
    }
    if (isPrice(sm.crowd.averageEntry) && isPrice(sm.crowd.currentPrice)) {
      return {
        averageEntry: sm.crowd.averageEntry,
        currentPrice: sm.crowd.currentPrice,
        source: "Crowd avg open entry",
        asOf: sm.crowd.currentQuoteAt ?? null,
      };
    }
  }
  return null;
}

/**
 * How far price has already moved in the setup's direction since the reference
 * (average open) entry. Positive = chasing; negative = price moved against the setup.
 */
export function calculateEntryDriftPct(params: {
  direction: "LONG" | "SHORT" | Side;
  referencePrice: number | null;
  currentPrice: number | null;
}): number | null {
  const { referencePrice, currentPrice } = params;
  if (!isPrice(referencePrice) || !isPrice(currentPrice)) return null;
  const dir = String(params.direction).toUpperCase() === "SHORT" ? "SHORT" : "LONG";
  const rawMovePct = ((currentPrice - referencePrice) / referencePrice) * 100;
  const chasePct = dir === "LONG" ? rawMovePct : -rawMovePct;
  return Number(chasePct.toFixed(2));
}

/* ------------------------------------------------------------------ */
/* Kill-switch evaluator                                               */
/* ------------------------------------------------------------------ */

export function evaluateKillSwitch(params: {
  ticket: WatchbookTicket;
  live: KillSwitchLiveInput;
  now?: string;
}): KillSwitchEvaluation {
  const { ticket, live } = params;
  const now = params.now ?? new Date().toISOString();

  if (ticket.status === "CLOSED") {
    return {
      ticketId: ticket.id,
      previousStatus: "CLOSED",
      nextStatus: "CLOSED",
      shouldFireAlert: false,
      triggeredReasons: ticket.triggeredReasons,
      warnings: ticket.warnings,
      initialBackerCount: ticket.initialBackerCount,
      currentBackerCount: ticket.currentBackerCount,
      backerAttritionPct: ticket.backerAttritionPct,
      initialHoldingCount: ticket.initialHoldingCount,
      currentHoldingCount: ticket.currentHoldingCount,
      holdingAttritionPct: ticket.holdingAttritionPct,
      thesisStatus: ticket.liveThesisStatus,
      thesisEndReason: ticket.liveEndReason,
      checkedAt: now,
    };
  }

  const threshold = ticket.maxBackerAttritionPct;
  const reasons: string[] = [];
  const warnings: string[] = [];

  // 0) Explicit user confirmation that the invalidation rule was met.
  if (live.manualWrongIf) {
    reasons.push(`INVALIDATION CONFIRMED BY USER: "${truncate(ticket.wrongIf, 140)}"`);
  }

  // 1) Thesis state: ended / stale / merged.
  const thesis = live.thesis;
  if (!thesis) {
    warnings.push("Thesis is not returned by Centaur right now (hidden, merged or unavailable).");
  } else {
    if (thesis.end) {
      const reason = thesis.end.reason ?? "ended";
      const at = thesis.end.at ? ` · ${thesis.end.at}` : "";
      reasons.push(`THESIS ENDED (${reason})${at} — ${truncate(ticket.thesisTitle, 90)}`);
    } else if (thesis.status === "stale") {
      warnings.push("Thesis status is STALE — no recent backer voices.");
    } else if (thesis.status !== "active" && thesis.status !== "emerging") {
      warnings.push(`Thesis status is ${String(thesis.status).toUpperCase()}.`);
    }
    if (thesis.mergedIntoThesisId && thesis.mergedIntoThesisId !== ticket.thesisId) {
      warnings.push(
        `Thesis was merged into #${thesis.mergedIntoThesisId}; re-check the merged thesis before acting.`,
      );
    }
  }

  // 2) Backer-count attrition against the snapshot taken at lock.
  const initialBackerCount = Math.max(0, ticket.initialBackerCount);
  const currentBackerCount = thesis
    ? Math.max(0, thesis.backerCount)
    : live.backers
      ? live.backers.length
      : ticket.currentBackerCount;
  const dropped = Math.max(0, initialBackerCount - currentBackerCount);
  const backerAttritionPct =
    initialBackerCount > 0 ? round1((dropped / initialBackerCount) * 100) : 0;
  if (initialBackerCount > 0 && dropped > 0) {
    if (backerAttritionPct >= threshold) {
      reasons.push(
        `Backer attrition: ${dropped}/${initialBackerCount} backers left since entry (${backerAttritionPct}% ≥ ${threshold}% threshold).`,
      );
    } else {
      warnings.push(
        `${dropped}/${initialBackerCount} backers left since entry (${backerAttritionPct}%).`,
      );
    }
  }

  // 3) Holding-backed backers: did the backers who actually held the asset exit?
  let currentHoldingBackerIds = ticket.currentHoldingBackerIds;
  let currentHoldingCount = ticket.currentHoldingCount;
  let holdingAttritionPct = ticket.holdingAttritionPct;
  const initialIds = ticket.initialHoldingBackerIds;
  if (live.backers) {
    currentHoldingBackerIds = live.backers
      .filter((b) => b.holding != null)
      .map((b) => b.traderId)
      .sort((a, b) => a - b);
    currentHoldingCount = currentHoldingBackerIds.length;
    const holdingSet = new Set(currentHoldingBackerIds);
    const exited = initialIds.filter((id) => !holdingSet.has(id));
    holdingAttritionPct = initialIds.length > 0 ? round1((exited.length / initialIds.length) * 100) : 0;
    if (initialIds.length > 0 && exited.length > 0) {
      if (holdingAttritionPct >= threshold) {
        reasons.push(
          `Holding backers exited: ${exited.length}/${initialIds.length} backers who held at entry no longer hold (${holdingAttritionPct}% ≥ ${threshold}%).`,
        );
      } else {
        warnings.push(
          `${exited.length}/${initialIds.length} holding backers exited since entry (${holdingAttritionPct}%).`,
        );
      }
    }
  }

  // 4) Leaders' direction reversal (Smart Money vs Crowd view).
  const opposite = ticket.direction === "LONG" ? "short" : "long";
  const liveSmart = live.smartDirection;
  const initialSmart = ticket.initialSmartDirection;
  if (liveSmart && liveSmart === opposite && initialSmart !== opposite) {
    reasons.push(
      `Leadership reversal: leaders now lean ${liveSmart.toUpperCase()} against your ${ticket.direction} position (at entry: ${
        initialSmart ? initialSmart.toUpperCase() : "no divergence flag"
      }).`,
    );
  }

  const freshStatus: KillSwitchStatus =
    reasons.length > 0 ? "KILL_SWITCH_TRIGGERED" : warnings.length > 0 ? "WARNING" : "ARMED";

  let nextStatus = freshStatus;
  let finalReasons = reasons;
  if (ticket.status === "KILL_SWITCH_TRIGGERED") {
    // A fired kill-switch is a historical fact on this ticket; keep it triggered until closed.
    nextStatus = "KILL_SWITCH_TRIGGERED";
    finalReasons = Array.from(new Set([...ticket.triggeredReasons, ...reasons]));
  }

  const shouldFireAlert =
    nextStatus === "KILL_SWITCH_TRIGGERED" && ticket.status !== "KILL_SWITCH_TRIGGERED";

  return {
    ticketId: ticket.id,
    previousStatus: ticket.status,
    nextStatus,
    shouldFireAlert,
    triggeredReasons: finalReasons,
    warnings,
    initialBackerCount,
    currentBackerCount,
    backerAttritionPct,
    initialHoldingCount: ticket.initialHoldingCount,
    currentHoldingCount,
    holdingAttritionPct,
    thesisStatus: thesis?.status ?? ticket.liveThesisStatus,
    thesisEndReason: thesis?.end?.reason ?? null,
    checkedAt: now,
  };
}

/**
 * Deterministic stress test: assumes a slice of the holding-backed backers exits and
 * both backer counts and holdings drop accordingly. Purely computational — never persisted.
 */
export function simulateExodus(params: {
  ticket: WatchbookTicket;
  exitPct?: number;
  now?: string;
}): { evaluation: KillSwitchEvaluation; exitCount: number; eligibleCount: number; exitPct: number } {
  const { ticket } = params;
  const now = params.now ?? new Date().toISOString();
  const eligible =
    ticket.currentHoldingBackerIds.length > 0
      ? ticket.currentHoldingBackerIds
      : ticket.initialHoldingBackerIds;
  const base: WatchbookTicket =
    ticket.status === "KILL_SWITCH_TRIGGERED"
      ? { ...ticket, status: "ARMED", triggeredReasons: [] }
      : ticket;
  const exitPct = params.exitPct ?? Math.min(100, ticket.maxBackerAttritionPct + 5);
  const baseCount = Math.max(ticket.initialHoldingBackerIds.length, 1);
  const exitCount = Math.min(
    eligible.length,
    Math.max(1, Math.ceil((exitPct / 100) * baseCount)),
  );
  const exitSet = new Set(eligible.slice(0, exitCount));
  const simulatedBackers: Pick<ThesisBacker, "traderId" | "holding" | "counts">[] = eligible
    .filter((id) => !exitSet.has(id))
    .map((traderId) => ({
      traderId,
      counts: true,
      holding: { positionId: 0, direction: ticket.direction.toLowerCase(), openedAt: now },
    }));
  const simulatedThesis = {
    thesisId: ticket.thesisId,
    status: ticket.liveThesisStatus ?? "active",
    importance: ticket.initialImportance,
    backerCount: Math.max(0, ticket.currentBackerCount - exitCount),
    end: ticket.liveEndReason ? { reason: ticket.liveEndReason, at: null } : null,
  };
  const evaluation = evaluateKillSwitch({
    ticket: base,
    live: { thesis: simulatedThesis, backers: simulatedBackers, smartDirection: ticket.liveSmartDirection },
    now,
  });
  return { evaluation, exitCount, eligibleCount: eligible.length, exitPct };
}

/* ------------------------------------------------------------------ */
/* Ticket builder                                                      */
/* ------------------------------------------------------------------ */

export function buildWatchbookTicket(params: {
  id: string;
  evidence: GateEvidence;
  detail: ThesisDetailData;
  gate: PolicyGateResult;
  policy: GuardrailPolicy;
  overrideReason: string | null;
  centaurRequestId: string | null;
  sourceUrls: string[];
  leadBackerProfileUrl: string | null;
  now?: string;
}): WatchbookTicket {
  const { evidence, detail, gate, policy } = params;
  const now = params.now ?? new Date().toISOString();
  const thesis: ThesisSummary = detail.thesis ?? evidence.thesis;
  const items = detail.backers?.items ?? [];
  const holdingIds = items
    .filter((b) => b.holding != null)
    .map((b) => b.traderId)
    .sort((a, b) => a - b);
  const direction = sideUpper(thesis.side);
  const entryDriftPctAtLock = evidence.entryReference
    ? calculateEntryDriftPct({
        direction,
        referencePrice: evidence.entryReference.averageEntry,
        currentPrice: evidence.entryReference.currentPrice,
      })
    : null;
  const initialBackerCount = Math.max(0, thesis.backerCount ?? items.length);
  const lead = evidence.leadBacker;

  return {
    id: params.id,
    createdAt: now,
    updatedAt: now,
    lastCheckedAt: null,
    status: "ARMED",
    mode: "LIVE_CENTAUR_DATA",
    assetId: evidence.asset.id,
    assetSymbol: evidence.asset.symbol,
    assetName: evidence.asset.name,
    direction,
    regimeAtLock: evidence.regime.regime,
    thesisId: thesis.id,
    thesisTitle: thesis.title,
    thesisStatement: thesis.statement,
    mustBeTrue: thesis.mustBeTrue ?? null,
    wrongIf:
      thesis.wrongIf?.trim() ||
      "No written invalidation rule supplied — the tracker monitors backer retention and positioning only.",
    category: thesis.category ?? null,
    horizon: thesis.horizon ?? null,
    debateCrux: thesis.debate?.crux ?? null,
    leadBackerName: lead?.traderName ?? "—",
    leadBackerTraderId: lead?.traderId ?? null,
    leadBackerProfileUrl: params.leadBackerProfileUrl,
    leadWinRatePct: evidence.leadPerformance?.winRatePercentage ?? null,
    leadSampleSize: evidence.leadPerformance?.positionsCount ?? null,
    entryDriftPctAtLock,
    initialBackerCount,
    initialHoldingCount: holdingIds.length,
    initialHoldingBackerIds: holdingIds,
    initialImportance: thesis.importance ?? 0,
    initialSmartDirection: evidence.regime.smartDirection,
    lockedAtPrice: evidence.entryReference?.currentPrice ?? null,
    averageEntryPrice: evidence.entryReference?.averageEntry ?? null,
    currentBackerCount: initialBackerCount,
    currentHoldingCount: holdingIds.length,
    currentHoldingBackerIds: holdingIds,
    liveBackerCount: null,
    liveThesisStatus: thesis.status ?? null,
    liveEndReason: thesis.end?.reason ?? null,
    liveSmartDirection: evidence.regime.smartDirection,
    backerAttritionPct: 0,
    holdingAttritionPct: 0,
    triggeredReasons: [],
    warnings: [],
    maxBackerAttritionPct: policy.maxBackerAttritionPct,
    policySnapshot: policy,
    overrideReason: gate.verdict === "BLOCKED" ? params.overrideReason : null,
    gateVerdictAtCreation: gate.verdict === "BLOCKED" ? "BLOCKED_OVERRIDDEN" : "APPROVED",
    centaurRequestId: params.centaurRequestId,
    sourceUrls: params.sourceUrls,
    closedAt: null,
    closeNote: null,
  };
}

/** Merge a kill-switch evaluation into a ticket (returns a new object; used by routes). */
export function applyKillSwitchEvaluation(
  ticket: WatchbookTicket,
  evaluation: KillSwitchEvaluation,
  opts: {
    liveSmartDirection?: string | null;
    currentHoldingBackerIds?: number[];
  } = {},
): WatchbookTicket {
  return {
    ...ticket,
    status: evaluation.nextStatus,
    updatedAt: evaluation.checkedAt,
    lastCheckedAt: evaluation.checkedAt,
    currentBackerCount: evaluation.currentBackerCount,
    liveBackerCount: evaluation.currentBackerCount,
    currentHoldingCount: evaluation.currentHoldingCount,
    currentHoldingBackerIds:
      opts.currentHoldingBackerIds !== undefined
        ? opts.currentHoldingBackerIds
        : ticket.currentHoldingBackerIds,
    backerAttritionPct: evaluation.backerAttritionPct,
    holdingAttritionPct: evaluation.holdingAttritionPct,
    liveThesisStatus: evaluation.thesisStatus,
    liveEndReason: evaluation.thesisEndReason,
    triggeredReasons: evaluation.triggeredReasons,
    warnings: evaluation.warnings,
    liveSmartDirection:
      opts.liveSmartDirection !== undefined
        ? opts.liveSmartDirection
        : ticket.liveSmartDirection,
  };
}

/* ------------------------------------------------------------------ */
/* Rule-aware suggestion candidates                                    */
/* ------------------------------------------------------------------ */

/**
 * Cheap, deterministic pre-filter for "Matched to your rules": picks the top live
 * theses worth fully evaluating against the trader's saved guardrail policy.
 * It applies the rule parts that are visible at radar level (directional + live
 * thesis, written wrong-if, not on the crowded side of a trap when the trap filter
 * is on) so the full gate only has to hydrate a small candidate set.
 */
export function pickSuggestionCandidates(params: {
  theses: ThesisSummary[];
  items: { assetId: number; regime: RegimeClassification }[];
  policy: GuardrailPolicy;
  maxCandidates?: number;
}): { assetId: number; thesisId: number }[] {
  const { theses, items, policy } = params;
  const limit = params.maxCandidates ?? 16;
  const regimeByAsset = new Map<number, RegimeClassification>();
  for (const item of items) regimeByAsset.set(item.assetId, item.regime);

  const seenAssets = new Set<number>();
  const out: { assetId: number; thesisId: number }[] = [];

  for (const thesis of theses) {
    if (out.length >= limit) break;
    if (typeof thesis.assetId !== "number") continue;
    if (thesis.kind !== "standard" || (thesis.side !== "long" && thesis.side !== "short")) continue;
    if (seenAssets.has(thesis.assetId)) continue;
    if (
      policy.requireLiveThesis &&
      (thesis.end != null || (thesis.status !== "active" && thesis.status !== "emerging"))
    ) {
      continue;
    }
    if (policy.requireWrongIfTrigger && !(thesis.wrongIf ?? "").trim()) continue;

    const regime = regimeByAsset.get(thesis.assetId);
    if (
      policy.blockExitLiquidityTraps &&
      regime?.regime === "EXIT_LIQUIDITY_TRAP" &&
      regime.trapSide === thesis.side
    ) {
      continue;
    }

    seenAssets.add(thesis.assetId);
    out.push({ assetId: thesis.assetId, thesisId: thesis.id });
  }
  return out;
}

export function emptyEvidenceSnapshot(): GateEvidenceSnapshot {
  return {
    winRatePct: null,
    sampleSize: null,
    sharpeRatio: null,
    smartMoneyDirection: null,
    crowdDirection: null,
    trapSide: null,
    entryDriftPct: null,
    wrongIfCount: 0,
    backerCount: null,
    holdingCount: null,
    wrongIf: null,
  };
}
