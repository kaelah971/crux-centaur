// Deterministic Pre-Trade Permission & Risk Guardrail Engine.
// Pure TypeScript: no network, React or Next.js imports. Runs identically in the
// browser (live preview) and on the server (authoritative check before a ticket is armed).

import type {
  GateEvidence,
  GateEvidenceSnapshot,
  GuardrailPolicy,
  PolicyGateResult,
  RuleEvaluation,
} from "./types";
import { calculateEntryDriftPct } from "./crux-engine";
import { fmtMoney, signed, sideUpper, truncate } from "./format";

export type PolicyPresetId = "discipline" | "explorer" | "contrarian";

export interface PolicyPreset {
  id: PolicyPresetId;
  label: string;
  tagline: string;
  policy: GuardrailPolicy;
}

export const GUARDRAIL_PRESETS: PolicyPreset[] = [
  {
    id: "discipline",
    label: "Discipline",
    tagline: "Blocks the crowded side, requires a real track record and a written invalidation rule.",
    policy: {
      minSampleSize: 20,
      minWinRatePct: 45,
      minSharpeRatio: null,
      maxEntryDriftPct: 8,
      blockExitLiquidityTraps: true,
      requireWrongIfTrigger: true,
      requireLiveThesis: true,
      maxBackerAttritionPct: 40,
    },
  },
  {
    id: "explorer",
    label: "Explorer",
    tagline: "Lower track-record floors; still blocks the crowded side.",
    policy: {
      minSampleSize: 10,
      minWinRatePct: 35,
      minSharpeRatio: null,
      maxEntryDriftPct: 15,
      blockExitLiquidityTraps: true,
      requireWrongIfTrigger: true,
      requireLiveThesis: true,
      maxBackerAttritionPct: 40,
    },
  },
  {
    id: "contrarian",
    label: "Contrarian",
    tagline: "Allows entries on the crowded side; still requires a live thesis and a written invalidation rule.",
    policy: {
      minSampleSize: 10,
      minWinRatePct: 30,
      minSharpeRatio: null,
      maxEntryDriftPct: 25,
      blockExitLiquidityTraps: false,
      requireWrongIfTrigger: true,
      requireLiveThesis: true,
      maxBackerAttritionPct: 50,
    },
  },
];

export const DEFAULT_GUARDRAIL_POLICY: GuardrailPolicy = { ...GUARDRAIL_PRESETS[0].policy };

export function policyForPreset(id: PolicyPresetId): GuardrailPolicy {
  const preset = GUARDRAIL_PRESETS.find((p) => p.id === id) ?? GUARDRAIL_PRESETS[0];
  return { ...preset.policy };
}

function clampNum(value: unknown, fallback: number, min: number, max: number): number {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

/** Merge untrusted input with defaults and clamp every field to a safe range. */
export function sanitizePolicy(input: unknown): GuardrailPolicy {
  const raw = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const def = DEFAULT_GUARDRAIL_POLICY;
  let minSharpeRatio: number | null = def.minSharpeRatio;
  if (raw.minSharpeRatio === null) {
    minSharpeRatio = null;
  } else if (raw.minSharpeRatio !== undefined) {
    const n = Number(raw.minSharpeRatio);
    minSharpeRatio = Number.isFinite(n) ? Math.min(20, Math.max(-5, n)) : def.minSharpeRatio;
  }
  return {
    minSampleSize: Math.round(clampNum(raw.minSampleSize, def.minSampleSize, 0, 500)),
    minWinRatePct: clampNum(raw.minWinRatePct, def.minWinRatePct, 0, 100),
    minSharpeRatio,
    maxEntryDriftPct: clampNum(raw.maxEntryDriftPct, def.maxEntryDriftPct, 0, 100),
    blockExitLiquidityTraps:
      typeof raw.blockExitLiquidityTraps === "boolean"
        ? raw.blockExitLiquidityTraps
        : def.blockExitLiquidityTraps,
    requireWrongIfTrigger:
      typeof raw.requireWrongIfTrigger === "boolean"
        ? raw.requireWrongIfTrigger
        : def.requireWrongIfTrigger,
    requireLiveThesis:
      typeof raw.requireLiveThesis === "boolean" ? raw.requireLiveThesis : def.requireLiveThesis,
    maxBackerAttritionPct: clampNum(raw.maxBackerAttritionPct, def.maxBackerAttritionPct, 5, 100),
  };
}

export function resolvePolicy(policy?: Partial<GuardrailPolicy> | null): GuardrailPolicy {
  return sanitizePolicy({ ...DEFAULT_GUARDRAIL_POLICY, ...(policy ?? {}) });
}

export function evaluatePolicyGate(params: {
  evidence: GateEvidence;
  policy?: Partial<GuardrailPolicy> | null;
}): PolicyGateResult {
  const policy = resolvePolicy(params.policy);
  const { evidence } = params;
  const { thesis, regime, leadPerformance, leadBacker, entryReference, asset } = evidence;
  const direction = sideUpper(thesis.side);
  const leadName = leadBacker?.traderName ?? "Lead backer";
  const evaluations: RuleEvaluation[] = [];

  // 0) Directional standard thesis
  const directional = thesis.kind === "standard" && (thesis.side === "long" || thesis.side === "short");
  evaluations.push({
    ruleId: "DIRECTIONAL_THESIS_CHECK",
    label: "Directional standard thesis",
    passed: directional,
    severity: "BLOCKER",
    actualDisplay: `${thesis.kind} · side ${thesis.side}`,
    thresholdDisplay: "standard thesis · long or short",
    reason: directional
      ? "Thesis is a directional long or short argument with a defined invalidation path."
      : `BLOCKED: ${thesis.kind === "technical" ? "Technical summary" : "Non-directional thesis"} cannot anchor a directional invalidation rule.`,
  });

  // 1) Crowding check — direction aware
  const isCrowded = regime.regime === "EXIT_LIQUIDITY_TRAP";
  const facingCrowd = isCrowded && regime.trapSide === (direction === "LONG" ? "long" : "short");
  const crowdedBlocked = policy.blockExitLiquidityTraps && facingCrowd;
  let trapReason: string;
  if (crowdedBlocked) {
    trapReason = `BLOCKED: ${asset.symbol} is a crowded trade for the ${direction} side — ${regime.headline}`;
  } else if (isCrowded && !facingCrowd) {
    trapReason = `Crowding flag present, but this ${direction} thesis is on the lighter side of the crowd, not the crowded side.`;
  } else if (isCrowded && facingCrowd && !policy.blockExitLiquidityTraps) {
    trapReason = "Crowding filter is disabled — you are proceeding on the crowded side of this trade.";
  } else {
    trapReason = `No crowding flag or leadership divergence against this ${direction} setup.`;
  }
  evaluations.push({
    ruleId: "EXIT_LIQUIDITY_TRAP_CHECK",
    label: "Crowding and position alignment",
    passed: !crowdedBlocked,
    severity: "BLOCKER",
    actualDisplay: isCrowded
      ? `${regime.label} · crowded side ${(regime.trapSide ?? "n/a").toUpperCase()} · thesis ${direction}`
      : `${regime.label} · thesis ${direction}`,
    thresholdDisplay: policy.blockExitLiquidityTraps
      ? "No entry on the crowded side of a trade"
      : "Crowding filter disabled",
    reason: trapReason,
  });

  // 2) Lead backer sample floor
  const sampleSize = leadPerformance?.positionsCount ?? 0;
  const sampled = leadPerformance?.sampledPositionsCount ?? null;
  const samplePassed = sampleSize >= policy.minSampleSize;
  evaluations.push({
    ruleId: "LEAD_BACKER_SAMPLE_FLOOR",
    label: "Lead backer — scored sample floor",
    passed: samplePassed,
    severity: "BLOCKER",
    actualDisplay: `${sampleSize} scored 30D position${sampleSize === 1 ? "" : "s"}${
      sampled !== null ? ` · ${sampled} sampled` : ""
    }${leadPerformance ? "" : " · no record"}`,
    thresholdDisplay: `>= ${policy.minSampleSize} scored 30D positions`,
    reason: samplePassed
      ? `Lead backer ${leadName} has ${sampleSize} scored 30D positions, meeting the floor of ${policy.minSampleSize}.`
      : `BLOCKED: Lead backer ${leadName} has only ${sampleSize}/${policy.minSampleSize} scored 30D positions.`,
  });

  // 3) Lead backer win-rate floor
  const winRate = leadPerformance?.winRatePercentage ?? null;
  const winRatePassed = sampleSize > 0 && winRate !== null && winRate >= policy.minWinRatePct;
  evaluations.push({
    ruleId: "LEAD_BACKER_WIN_RATE_FLOOR",
    label: "Lead backer — 30D win rate",
    passed: winRatePassed,
    severity: "BLOCKER",
    actualDisplay:
      winRate !== null && sampleSize > 0
        ? `${winRate.toFixed(1)}% (${sampleSize} scored 30D positions)`
        : "Unverified — no 30D win rate",
    thresholdDisplay: `>= ${policy.minWinRatePct.toFixed(1)}%`,
    reason: winRatePassed
      ? `Lead backer win rate (${winRate?.toFixed(1)}% across ${sampleSize} scored 30D positions) clears the ${policy.minWinRatePct}% floor.`
      : `BLOCKED: Lead backer 30D win rate (${
          winRate !== null && sampleSize > 0 ? `${winRate.toFixed(1)}% across ${sampleSize} scored positions` : "unavailable"
        }) is below your ${policy.minWinRatePct}% floor.`,
  });

  // 4) Optional Sharpe floor
  if (policy.minSharpeRatio !== null) {
    const sharpe = leadPerformance?.sharpeRatio ?? null;
    const sharpePassed = sampleSize > 0 && sharpe !== null && sharpe >= policy.minSharpeRatio;
    evaluations.push({
      ruleId: "LEAD_BACKER_SHARPE_FLOOR",
      label: "Lead backer — risk-adjusted Sharpe",
      passed: sharpePassed,
      severity: "BLOCKER",
      actualDisplay: sharpe !== null && sampleSize > 0 ? sharpe.toFixed(2) : "N/A",
      thresholdDisplay: `>= ${policy.minSharpeRatio.toFixed(2)}`,
      reason: sharpePassed
        ? `Sharpe ratio (${sharpe?.toFixed(2)}) meets your ${policy.minSharpeRatio.toFixed(2)} floor.`
        : `BLOCKED: Sharpe ratio (${sharpe !== null ? sharpe.toFixed(2) : "unavailable"}) is below ${policy.minSharpeRatio.toFixed(2)}.`,
    });
  }

  // 5) Entry drift guardrail
  const drift = entryReference
    ? calculateEntryDriftPct({
        direction,
        referencePrice: entryReference.averageEntry,
        currentPrice: entryReference.currentPrice,
      })
    : null;
  const driftPassed = drift === null || drift <= policy.maxEntryDriftPct;
  let driftActual: string;
  let driftReason: string;
  if (drift !== null && entryReference) {
    driftActual = `${signed(drift)}% move · avg entry ${fmtMoney(entryReference.averageEntry)} → live ${fmtMoney(
      entryReference.currentPrice,
    )} (${entryReference.source})`;
    driftReason = driftPassed
      ? `Price drift (${signed(drift)}%) is inside your +${policy.maxEntryDriftPct}% entry window.`
      : `BLOCKED: Price has already moved ${signed(drift)}% in the ${direction} direction from the average open entry — exceeds the +${policy.maxEntryDriftPct}% entry window.`;
  } else {
    driftActual = "No open-position price reference available";
    driftReason = "No price reference for this asset in Centaur's signal snapshot — drift check skipped (price risk not assessed).";
  }
  evaluations.push({
    ruleId: "ENTRY_DRIFT_GUARDRAIL",
    label: "Max entry price drift",
    passed: driftPassed,
    severity: "BLOCKER",
    actualDisplay: driftActual,
    thresholdDisplay: `<= ${policy.maxEntryDriftPct.toFixed(1)}% move from avg open entry`,
    reason: driftReason,
  });

  // 6) Written invalidation rule required
  const wrongIf = (thesis.wrongIf ?? "").trim();
  const wrongIfPassed = !policy.requireWrongIfTrigger || wrongIf.length > 0;
  let wrongIfReason: string;
  if (wrongIfPassed) {
    wrongIfReason = wrongIf.length
      ? "Thesis carries an explicit invalidation rule for the tracker to watch."
      : "Invalidation rule requirement is disabled — the paper position will monitor backers and positioning only.";
  } else {
    wrongIfReason = "BLOCKED: No invalidation rule on this thesis — CRUX needs a written condition to track an exit.";
  }
  evaluations.push({
    ruleId: "THESIS_WRONG_IF_REQUIRED",
    label: "Written invalidation rule",
    passed: wrongIfPassed,
    severity: "BLOCKER",
    actualDisplay: wrongIf ? `Present: "${truncate(wrongIf, 80)}"` : "Missing",
    thresholdDisplay: policy.requireWrongIfTrigger ? ">= 1 invalidation condition" : "Optional",
    reason: wrongIfReason,
  });

  // 7) Thesis must be live (not ended / stale)
  const endedReason = thesis.end?.reason ?? null;
  const statusLive =
    !thesis.end && (thesis.status === "active" || thesis.status === "emerging");
  const livePassed = !policy.requireLiveThesis || statusLive;
  let liveReason: string;
  if (livePassed) {
    liveReason = policy.requireLiveThesis
      ? `Thesis is live (${thesis.status}).`
      : "Live-thesis requirement is disabled.";
  } else if (thesis.end) {
    liveReason = `BLOCKED: Thesis has already ended (${endedReason ?? "ended"}).`;
  } else {
    liveReason = `BLOCKED: Thesis is ${String(thesis.status).toUpperCase()} — only active or emerging theses can be tracked.`;
  }
  evaluations.push({
    ruleId: "THESIS_LIVE_CHECK",
    label: "Thesis is live",
    passed: livePassed,
    severity: "BLOCKER",
    actualDisplay: `${String(thesis.status).toUpperCase()}${endedReason ? ` · ended: ${endedReason}` : ""}`,
    thresholdDisplay: policy.requireLiveThesis ? "active or emerging · no end" : "Live check disabled",
    reason: liveReason,
  });

  const blockers = evaluations.filter((e) => !e.passed && e.severity === "BLOCKER");
  const passedCount = evaluations.filter((e) => e.passed).length;
  const evidenceSnapshot: GateEvidenceSnapshot = {
    winRatePct: winRate !== null && sampleSize > 0 ? winRate : null,
    sampleSize: leadPerformance ? sampleSize : null,
    sharpeRatio: leadPerformance?.sharpeRatio ?? null,
    smartMoneyDirection: regime.smartDirection,
    crowdDirection: regime.crowdDirection,
    trapSide: regime.trapSide,
    entryDriftPct: drift,
    wrongIfCount: wrongIf ? 1 : 0,
    backerCount: Number.isFinite(thesis.backerCount) ? thesis.backerCount : null,
    holdingCount: null,
    wrongIf: wrongIf || null,
  };

  return {
    verdict: blockers.length === 0 ? "APPROVED" : "BLOCKED",
    passedCount,
    totalRules: evaluations.length,
    blockers,
    evaluations,
    evidenceSnapshot,
  };
}
