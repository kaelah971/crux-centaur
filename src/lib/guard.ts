// CRUX Guard — the pre-trade permission check exposed over REST (/api/guard) and MCP (/api/mcp).
// One deterministic call answers: may this trade be copied right now, under which rules,
// backed by which live Centaur thesis, with what wrong-if — and who is actually holding?

import "server-only";
import { describeCentaurError, centaurGet } from "./centaur";
import { summarizePositions } from "./book-engine";
import { calculateEntryDriftPct, emptyEvidenceSnapshot, pickEntryReference } from "./crux-engine";
import {
  buildInspectBundle,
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
    const { buildRadarData } = await import("./hydrate");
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

export async function runGuardCheck(input: GuardCheckInput): Promise<GuardResult> {
  const requestedSide = normalizeSide(input.side);
  const { policy, preset } = resolveGuardPolicy({ policy: input.policy, preset: input.preset });

  const target = await resolveGuardAsset({ assetId: input.assetId, symbol: input.symbol });
  if (!target) {
    throw new GuardInputError(
      `Unknown asset "${String(input.symbol ?? input.assetId ?? "").slice(0, 24)}". Pass an assetId or a ticker Centaur tracks, e.g. BTC, NVDA, COHR, SP500.`,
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
      verdict: "BLOCKED",
      allowed: false,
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
      note: "No live structured thesis on this asset right now — CRUX cannot permit a copy trade without one.",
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

  const note = allowed
    ? `APPROVED under ${preset} rules (${gate.passedCount}/${gate.totalRules} checks passed). Open a paper position tracked against the thesis and its written invalidation rule.`
    : `BLOCKED under ${preset} rules — ${blockers.length} blocker${blockers.length === 1 ? "" : "s"}: ${blockers
        .map((b) => b.ruleId)
        .join(", ")}.`;

  return {
    generatedAt: new Date().toISOString(),
    verdict: allowed ? "APPROVED" : "BLOCKED",
    allowed,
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
    passedCount: gate.passedCount + (requestedSide && requestedSide !== thesis.side ? 1 : 0),
    totalRules: gate.totalRules + (requestedSide && requestedSide !== thesis.side ? 1 : 0),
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

/** Small summary for the MCP tools/list + docs. */
export const GUARD_TOOL_DOCS = [
  {
    name: "crux_check_trade",
    description:
      "Check a social trade against CRUX before copying it. Reads the live Centaur thesis, the selected guardrail preset (discipline, explorer, contrarian), crowd and leadership positioning, entry drift and a written invalidation rule. Returns APPROVED or BLOCKED with every rule, failing blockers, the invalidation rule, asset-level holder counts and any open paper position.",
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
          description: "Saved rule preset to apply. Defaults to discipline.",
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
