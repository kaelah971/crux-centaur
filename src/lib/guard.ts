// CRUX Guard — the pre-trade permission check exposed over REST (/api/guard) and MCP (/api/mcp).
// Two ways in, one deterministic answer:
//   • belief (recommended trade): one belief → matched live Centaur thesis → recommended side,
//     why, written invalidation rule and an APPROVED / BLOCKED rule check.
//   • symbol + side (trade check): may this specific trade be taken right now, under which rules,
//     backed by which live thesis, with what invalidation rule — and who is actually holding?

import "server-only";
import { describeCentaurError, centaurGet } from "./centaur";
import { matchThesesToBelief } from "./belief-engine";
import { beliefDocsFromRadar, beliefMatchesFromResult, cleanBeliefList } from "./belief-view";
import { buildGuardRecommendation, guardNote, normalizeBeliefText } from "./guard-belief";
import { summarizePositions } from "./book-engine";
import { calculateEntryDriftPct, emptyEvidenceSnapshot, pickEntryReference } from "./crux-engine";
import {
  buildInspectBundle,
  buildRadarData,
  fetchAssetsByIds,
  fetchAssetTheses,
  fetchOpenPositions,
} from "./hydrate";
import { openReturnFor } from "./thesis-view";
import {
  GUARDRAIL_PRESETS,
  evaluatePolicyGate,
  policyForPreset,
  sanitizePolicy,
  type PolicyPresetId,
} from "./policy-engine";
import { readState } from "./store";
import type {
  AssetInfo,
  AssetPositionSummary,
  GateEvidenceSnapshot,
  GuardResult,
  GuardrailPolicy,
  MarketRegime,
  RuleEvaluation,
  ThesisSummary,
} from "./types";

export class GuardInputError extends Error {
  readonly status: number;
  readonly code: string;
  constructor(message: string, code = "INVALID_INPUT", status = 422) {
    super(message);
    this.name = "GuardInputError";
    this.code = code;
    this.status = status;
  }
}

export interface GuardCheckInput {
  assetId?: number | null;
  symbol?: string | null;
  thesisId?: number | null;
  side?: string | null;
  preset?: string | null;
  policy?: unknown;
  /** Plain-English belief. When present, CRUX returns a recommended trade instead of checking a symbol. */
  belief?: string | null;
  /** Optional context chips that act as a light prior on belief matching. */
  markets?: unknown;
  narratives?: unknown;
}

/** Context that only applies to belief → recommended trade calls. */
interface GuardExtras {
  mode: "check" | "belief";
  belief: string | null;
  beliefMatch: GuardResult["beliefMatch"];
}

function normalizeSide(raw: unknown): "long" | "short" | null {
  if (raw === undefined || raw === null || raw === "") return null;
  const s = String(raw).trim().toLowerCase();
  if (s === "long" || s === "buy" || s === "bull") return "long";
  if (s === "short" || s === "sell" || s === "bear") return "short";
  throw new GuardInputError(`side must be "long" or "short" (received "${String(raw).slice(0, 20)}").`);
}

function resolveGuardPolicy(input: { policy?: unknown; preset?: unknown }): {
  policy: GuardrailPolicy;
  preset: string;
} {
  if (input.policy && typeof input.policy === "object") {
    return { policy: sanitizePolicy(input.policy), preset: "custom" };
  }
  const raw = typeof input.preset === "string" ? input.preset.trim().toLowerCase() : "";
  const id = (GUARDRAIL_PRESETS.some((p) => p.id === raw) ? raw : "discipline") as PolicyPresetId;
  return { policy: policyForPreset(id), preset: id };
}

/** Resolve a ticker/symbol or numeric assetId to a live Centaur asset. */
export async function resolveGuardAsset(input: {
  assetId?: number | null;
  symbol?: string | null;
}): Promise<{ assetId: number; symbol: string; name: string } | null> {
  if (typeof input.assetId === "number" && Number.isInteger(input.assetId) && input.assetId > 0) {
    const map = await fetchAssetsByIds([input.assetId]).catch(() => new Map<number, AssetInfo>());
    const asset = map.get(input.assetId);
    if (asset && asset.symbol && !asset.symbol.startsWith("#")) {
      return { assetId: asset.id, symbol: asset.symbol, name: asset.name };
    }
    return null;
  }
  const sym = String(input.symbol ?? "").trim().replace(/^\$/, "").toUpperCase();
  if (!sym || sym.length > 16) return null;

  // 1) Centaur asset discovery search.
  try {
    const res = await centaurGet<{ results?: AssetInfo[] }>(
      "/assets",
      { search: sym, limit: 12 },
      { ttlMs: 300_000 },
    );
    const rows = res.data?.results ?? [];
    const exact = rows.find(
      (a) =>
        (a.symbol ?? "").toUpperCase() === sym ||
        (a.slug ?? "").toUpperCase() === sym ||
        (a.name ?? "").toUpperCase() === sym,
    );
    if (exact) return { assetId: exact.id, symbol: exact.symbol, name: exact.name };
  } catch {
    // fall through to radar scan
  }

  // 2) Scan the live radar (signals + top theses + their assets).
  try {
    const radar = await buildRadarData();
    const hit = Object.values(radar.assetMap).find(
      (a) =>
        (a.symbol ?? "").toUpperCase() === sym ||
        (a.slug ?? "").toUpperCase() === sym ||
        (a.name ?? "").toUpperCase() === sym,
    );
    if (hit) return { assetId: hit.id, symbol: hit.symbol, name: hit.name };
  } catch {
    // ignore
  }
  return null;
}

/**
 * Match a belief against live Centaur theses, then run the same guardrail gate on the top match.
 * Returns the recommended trade (side, asset, why, invalidation rule) with its APPROVED / BLOCKED verdict.
 */
export async function runGuardRecommendation(
  belief: string,
  opts: { preset?: string | null; policy?: unknown; markets?: unknown; narratives?: unknown } = {},
): Promise<GuardResult> {
  const normalized = normalizeBeliefText(belief);
  if (!normalized.ok) throw new GuardInputError(normalized.message, normalized.code, 422);

  let radar;
  try {
    radar = await buildRadarData();
  } catch (err) {
    throw new GuardInputError(describeCentaurError(err), "CENTAUR_ERROR", 502);
  }

  const docs = beliefDocsFromRadar(radar);
  if (docs.length === 0) {
    const thesisDegraded = radar.degraded.find((d) => d.source === "Theses");
    if (thesisDegraded) {
      throw new GuardInputError(thesisDegraded.message, "CENTAUR_ERROR", 502);
    }
    throw new GuardInputError(
      "Centaur returned no live theses right now, so CRUX cannot recommend a trade.",
      "NO_LIVE_THESES",
      503,
    );
  }

  const result = matchThesesToBelief({
    belief: normalized.belief,
    context: { markets: cleanBeliefList(opts.markets), narratives: cleanBeliefList(opts.narratives) },
    theses: docs,
  });
  const matches = beliefMatchesFromResult(radar, result);
  const top = matches[0];
  if (!top) {
    throw new GuardInputError(
      `No live Centaur thesis matches that belief right now (${docs.length} live theses checked). Name the asset or theme more directly, or check a specific trade with symbol + side.`,
      "NO_BELIEF_MATCH",
      404,
    );
  }

  const extras: GuardExtras = {
    mode: "belief",
    belief: normalized.belief,
    beliefMatch: {
      score: top.score,
      strength: top.strength,
      matchedTerms: top.matchedTerms,
      evaluated: result.evaluated,
      matchedCount: result.matchedCount,
      alternatives: matches.slice(1).map((m) => ({
        thesisId: m.thesisId,
        assetId: m.assetId,
        symbol: m.symbol,
        name: m.name,
        side: m.side,
        title: m.title,
        score: m.score,
        strength: m.strength,
        matchedTerms: m.matchedTerms,
        invalidationRule: m.wrongIf,
      })),
    },
  };

  return evaluateGuardCheck(
    { assetId: top.assetId, thesisId: top.thesisId, side: null, preset: opts.preset, policy: opts.policy },
    extras,
  );
}

/**
 * Run Guard. Pass `belief` (on its own) for a recommended trade, or `symbol`/`assetId` (+ optional
 * `side`, `thesisId`) to check a specific trade.
 */
export async function runGuardCheck(input: GuardCheckInput): Promise<GuardResult> {
  if (typeof input.belief === "string") {
    const normalized = normalizeBeliefText(input.belief);
    if (!normalized.ok) throw new GuardInputError(normalized.message, normalized.code, 422);
    const hasTradeTarget =
      input.assetId != null ||
      (typeof input.symbol === "string" && input.symbol.trim() !== "") ||
      input.thesisId != null ||
      (typeof input.side === "string" && input.side.trim() !== "");
    if (hasTradeTarget) {
      throw new GuardInputError(
        "Send either a belief (for a recommended trade) or a symbol/side (to check a specific trade), not both.",
        "AMBIGUOUS_INPUT",
        422,
      );
    }
    return runGuardRecommendation(normalized.belief, {
      preset: input.preset,
      policy: input.policy,
      markets: input.markets,
      narratives: input.narratives,
    });
  }
  return evaluateGuardCheck(input, { mode: "check", belief: null, beliefMatch: null });
}

async function evaluateGuardCheck(input: GuardCheckInput, extras: GuardExtras): Promise<GuardResult> {
  const requestedSide = normalizeSide(input.side);
  const { policy, preset } = resolveGuardPolicy({ policy: input.policy, preset: input.preset });

  const target = await resolveGuardAsset({ assetId: input.assetId, symbol: input.symbol });
  if (!target) {
    throw new GuardInputError(
      `Unknown asset "${String(input.symbol ?? input.assetId ?? "").slice(0, 24)}". Pass a belief, or a symbol / assetId Centaur tracks, e.g. BTC, NVDA, COHR, SP500.`,
      "UNKNOWN_ASSET",
    );
  }

  const requestedThesisId =
    typeof input.thesisId === "number" && Number.isInteger(input.thesisId) && input.thesisId > 0
      ? input.thesisId
      : null;

  let bundle;
  try {
    if (requestedThesisId === null) {
      // Pick the highest-ranked live directional standard thesis for the asset, then hydrate it.
      let list: ThesisSummary[] = [];
      try {
        const res = await fetchAssetTheses(target.assetId);
        list = res.data.theses ?? [];
      } catch {
        list = [];
      }
      const pick =
        list.find(
          (t) =>
            t.kind === "standard" &&
            (t.side === "long" || t.side === "short") &&
            !t.end &&
            (t.status === "active" || t.status === "emerging"),
        ) ??
        list.find((t) => t.kind === "standard" && (t.side === "long" || t.side === "short")) ??
        list[0] ??
        null;
      bundle = await buildInspectBundle(target.assetId, pick?.id ?? null);
    } else {
      bundle = await buildInspectBundle(target.assetId, requestedThesisId);
    }
  } catch (err) {
    throw new GuardInputError(describeCentaurError(err), "CENTAUR_ERROR", 502);
  }

  const evidence = bundle.evidence;
  const thesis = bundle.selectedThesis?.summary ?? null;
  const signals = bundle.signals;

  let positions: AssetPositionSummary | null = null;
  try {
    const pr = await fetchOpenPositions([target.assetId], 200);
    if (pr) {
      positions = summarizePositions(
        target.assetId,
        pr.data.results ?? [],
        Boolean(pr.data.meta?.hasMore),
      );
    }
  } catch {
    positions = null;
  }

  const state = await readState().catch(() => null);
  const existingTicket =
    thesis && state
      ? state.tickets.find((t) => t.thesisId === thesis.id && t.status !== "CLOSED") ?? null
      : null;
  const openTicket = existingTicket ? { id: existingTicket.id, status: existingTicket.status } : null;
  const requestIds = bundle.requestIds ?? {};

  if (!evidence || !thesis) {
    return {
      generatedAt: new Date().toISOString(),
      mode: extras.mode,
      belief: extras.belief,
      verdict: "BLOCKED",
      allowed: false,
      recommendation: null,
      beliefMatch: extras.beliefMatch,
      asset: { id: target.assetId, symbol: target.symbol, name: target.name },
      thesis: null,
      policy,
      preset,
      passedCount: 0,
      totalRules: 1,
      blockers: [
        {
          ruleId: "LIVE_THESIS_REQUIRED",
          label: "Live structured thesis with a written invalidation rule",
          actual: "No structured Centaur thesis returned for this asset",
          threshold: ">= 1 live directional thesis",
          reason:
            "BLOCKED: Centaur has no structured thesis on this asset right now, so CRUX cannot gate the trade or record an invalidation rule.",
        },
      ],
      rules: [
        {
          ruleId: "LIVE_THESIS_REQUIRED",
          label: "Live structured thesis with a written invalidation rule",
          passed: false,
          actual: "No thesis",
          threshold: ">= 1 live directional thesis",
        },
      ],
      evidence: { ...emptyEvidenceSnapshot(), holdingCount: 0 },
      market: {
        regime: bundle.regime?.regime ?? null,
        plan: null,
        livePrice: null,
        avgCrowdEntry: null,
        entryDriftPct: null,
        openReturnPct: null,
      },
      positions,
      openTicket,
      requestIds,
      note:
        extras.mode === "belief"
          ? `Belief matched ${target.symbol}, but Centaur returned no live structured thesis detail that CRUX can gate.`
          : "No live structured thesis on this asset right now — CRUX cannot permit a trade without one.",
    };
  }

  const gate = evaluatePolicyGate({ evidence, policy });
  const direction: "LONG" | "SHORT" = thesis.side === "short" ? "SHORT" : "LONG";
  const entryReference = pickEntryReference(signals);
  const drift = entryReference
    ? calculateEntryDriftPct({
        direction,
        referencePrice: entryReference.averageEntry,
        currentPrice: entryReference.currentPrice,
      })
    : null;

  const rules = gate.evaluations.map((r: RuleEvaluation) => ({
    ruleId: r.ruleId as string,
    label: r.label,
    passed: r.passed,
    actual: r.actualDisplay,
    threshold: r.thresholdDisplay,
  }));
  const blockers = gate.blockers.map((r: RuleEvaluation) => ({
    ruleId: r.ruleId as string,
    label: r.label,
    actual: r.actualDisplay,
    threshold: r.thresholdDisplay,
    reason: r.reason,
  }));
  let allowed = gate.verdict === "APPROVED";

  if (requestedSide && requestedSide !== thesis.side) {
    allowed = false;
    const ruleId = "SIDE_MISMATCH";
    const label = `Requested ${requestedSide.toUpperCase()} vs live thesis side`;
    const actual = `asked ${requestedSide.toUpperCase()} · live thesis is ${thesis.side.toUpperCase()}`;
    const threshold = `requested side must match the live ${thesis.side.toUpperCase()} thesis`;
    blockers.unshift({
      ruleId,
      label,
      actual,
      threshold,
      reason: `BLOCKED: No live ${requestedSide.toUpperCase()} thesis backs this asset — Centaur's live thesis is ${thesis.side.toUpperCase()} (${thesis.title}).`,
    });
    rules.unshift({ ruleId, label, passed: false, actual, threshold });
  }

  const evidenceSnapshot: GateEvidenceSnapshot = {
    ...gate.evidenceSnapshot,
    holdingCount: bundle.holdingCount ?? null,
  };

  const mismatch = Boolean(requestedSide && requestedSide !== thesis.side);
  const totalRules = gate.totalRules + (mismatch ? 1 : 0);
  const passedCount = gate.passedCount;
  const invalidationRule = thesis.wrongIf?.trim() || null;
  const verdict: GuardResult["verdict"] = allowed ? "APPROVED" : "BLOCKED";

  const recommendation = buildGuardRecommendation({
    side: thesis.side,
    symbol: evidence.asset.symbol,
    name: evidence.asset.name,
    assetId: evidence.asset.id,
    thesisId: thesis.id,
    title: thesis.title,
    statement: thesis.statement,
    invalidationRule,
    verdict,
    preset,
    passedCount,
    totalRules,
    blockers,
  });

  const note = guardNote({
    mode: extras.mode,
    preset,
    allowed,
    symbol: evidence.asset.symbol,
    side: direction,
    title: thesis.title,
    passedCount,
    totalRules,
    invalidationRule,
    blockerIds: blockers.map((b) => b.ruleId),
  });

  return {
    generatedAt: new Date().toISOString(),
    mode: extras.mode,
    belief: extras.belief,
    verdict,
    allowed,
    recommendation,
    beliefMatch: extras.beliefMatch,
    asset: { id: evidence.asset.id, symbol: evidence.asset.symbol, name: evidence.asset.name },
    thesis: {
      id: thesis.id,
      side: thesis.side,
      title: thesis.title,
      statement: thesis.statement,
      status: thesis.status,
      wrongIf: thesis.wrongIf ?? null,
      backerCount: thesis.backerCount,
      category: thesis.category ?? null,
      horizon: thesis.horizon ?? null,
    },
    policy,
    preset,
    passedCount,
    totalRules,
    blockers,
    rules,
    evidence: evidenceSnapshot,
    market: {
      regime: evidence.regime.regime as MarketRegime,
      plan: thesis.side === "short" ? "short" : "long",
      livePrice: entryReference?.currentPrice ?? null,
      avgCrowdEntry: entryReference?.averageEntry ?? null,
      entryDriftPct: drift,
      openReturnPct: openReturnFor(signals),
    },
    positions,
    openTicket,
    requestIds,
    note,
  };
}

/** Tool definitions for MCP tools/list + docs. */
export const GUARD_TOOL_DOCS = [
  {
    name: "crux_recommend_trade",
    description:
      "Turn one plain-English market belief into one rule-checked recommended trade. Matches the belief to live Centaur theses, applies CRUX guardrails (discipline, explorer, contrarian or a custom policy), and returns the recommended side, asset, why, written invalidation rule, APPROVED or BLOCKED verdict, every rule with actual vs threshold, failing blockers, alternative matches, crowd context, actual holder counts and any open paper position.",
    inputSchema: {
      type: "object",
      properties: {
        belief: {
          type: "string",
          description:
            "One sentence about what you believe, e.g. 'AI capex keeps running hot into 2027' or 'Rate cuts are coming sooner than the market thinks'.",
        },
        preset: {
          type: "string",
          enum: ["discipline", "explorer", "contrarian"],
          description: "Guardrail preset to apply. Defaults to discipline.",
        },
        markets: {
          type: "array",
          items: { type: "string" },
          description: "Optional context prior, e.g. [\"stocks\", \"crypto\"].",
        },
        narratives: {
          type: "array",
          items: { type: "string" },
          description: "Optional context prior, e.g. [\"ai\", \"rates\"].",
        },
        policy: {
          type: "object",
          description:
            "Optional custom GuardrailPolicy object. Same fields as /portfolio?tab=rules; overrides preset.",
        },
      },
      required: ["belief"],
    },
  },
  {
    name: "crux_check_trade",
    description:
      "Check a specific trade against CRUX before taking it. Reads the live Centaur thesis, the selected guardrail preset (discipline, explorer, contrarian), crowd and leadership positioning, entry drift and a written invalidation rule. Returns APPROVED or BLOCKED with every rule, failing blockers, the invalidation rule, asset-level holder counts and any open paper position.",
    inputSchema: {
      type: "object",
      properties: {
        symbol: { type: "string", description: "Ticker Centaur tracks, e.g. BTC, NVDA, COHR, SP500." },
        side: {
          type: "string",
          enum: ["long", "short"],
          description: "Side the caller intends to trade. If it opposes the live thesis side, CRUX blocks with SIDE_MISMATCH.",
        },
        preset: {
          type: "string",
          enum: ["discipline", "explorer", "contrarian"],
          description: "Guardrail preset to apply. Defaults to discipline.",
        },
        policy: {
          type: "object",
          description: "Optional custom GuardrailPolicy object. Overrides preset.",
        },
      },
      required: ["symbol"],
    },
  },
  {
    name: "crux_list_tickets",
    description: "List CRUX paper positions (tracking, review, exit triggered or closed) with their invalidation rule and current state.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "crux_ticket_status",
    description: "Get one CRUX paper position: status, invalidation rule, backer attrition, triggered reasons and live or next check info.",
    inputSchema: {
      type: "object",
      properties: { ticketId: { type: "string", description: "Paper position id (or prefix)." } },
      required: ["ticketId"],
    },
  },
] as const;
