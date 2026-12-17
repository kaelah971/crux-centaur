// Pure helpers for Guard's belief → recommended trade flow. No network, React or
// server-only imports so the rules can be unit-tested and shared by REST + MCP.

import type { GuardRecommendation } from "./types";

export type BeliefTextResult =
  | { ok: true; belief: string }
  | { ok: false; code: "BELIEF_TOO_SHORT" | "BELIEF_TOO_LONG"; message: string };

/** Collapse whitespace and enforce 3–400 characters, matching /api/belief. */
export function normalizeBeliefText(raw: unknown): BeliefTextResult {
  const belief = typeof raw === "string" ? raw.trim().replace(/\s+/g, " ") : "";
  if (belief.length < 3) {
    return {
      ok: false,
      code: "BELIEF_TOO_SHORT",
      message: "Write at least a few words about what you believe.",
    };
  }
  if (belief.length > 400) {
    return {
      ok: false,
      code: "BELIEF_TOO_LONG",
      message: "Keep the belief under 400 characters.",
    };
  }
  return { ok: true, belief };
}

export function buildGuardRecommendation(input: {
  side: string;
  symbol: string;
  name: string;
  assetId: number;
  thesisId: number;
  title: string;
  statement: string;
  invalidationRule: string | null;
  verdict: "APPROVED" | "BLOCKED";
  preset: string;
  passedCount: number;
  totalRules: number;
  blockers: { ruleId: string }[];
}): GuardRecommendation {
  const side: "LONG" | "SHORT" = input.side.toLowerCase() === "short" ? "SHORT" : "LONG";
  return {
    side,
    symbol: input.symbol,
    name: input.name,
    assetId: input.assetId,
    thesisId: input.thesisId,
    title: input.title,
    why: input.statement || input.title,
    invalidationRule: input.invalidationRule,
    verdict: input.verdict,
    action: input.verdict === "APPROVED" ? "TAKE" : "SKIP",
    preset: input.preset,
    passedCount: input.passedCount,
    totalRules: input.totalRules,
    blockers: input.blockers.map((b) => b.ruleId),
  };
}

export function guardNote(input: {
  mode: "check" | "belief";
  preset: string;
  allowed: boolean;
  symbol: string;
  side: string;
  title: string;
  passedCount: number;
  totalRules: number;
  invalidationRule: string | null;
  blockerIds: string[];
}): string {
  const blockers = input.blockerIds;
  const blockedCount = `${blockers.length} blocker${blockers.length === 1 ? "" : "s"}`;
  const blockedIds = blockers.join(", ") || "none";
  if (input.mode === "belief") {
    const headline = `Recommended trade: ${input.side} ${input.symbol} — "${input.title}".`;
    if (input.allowed) {
      return `${headline} APPROVED under ${input.preset} rules (${input.passedCount}/${input.totalRules} checks passed). Invalidation rule: ${
        input.invalidationRule?.trim() || "not written"
      }.`;
    }
    return `${headline} BLOCKED under ${input.preset} rules — ${blockedCount}: ${blockedIds}.`;
  }
  if (input.allowed) {
    return `APPROVED under ${input.preset} rules (${input.passedCount}/${input.totalRules} checks passed). Open a paper position tracked against the thesis and its written invalidation rule.`;
  }
  return `BLOCKED under ${input.preset} rules — ${blockedCount}: ${blockedIds}.`;
}
