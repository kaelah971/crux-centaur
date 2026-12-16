// Rule-aware suggestions: evaluates the top live theses against the trader's saved
// guardrail policy and returns the ones that pass ("Matched to your rules").
//
// Reads here are cacheable (detail 30s, signals 15s, stats 5m) because suggestions are a
// discovery aid — the authoritative gate at arm time still re-hydrates fresh evidence.

import type { NextRequest } from "next/server";
import { describeCentaurError } from "@/lib/centaur";
import { pickSuggestionCandidates } from "@/lib/crux-engine";
import { buildInspectBundle, buildRadarData } from "@/lib/hydrate";
import { jsonError } from "@/lib/http";
import { evaluatePolicyGate, sanitizePolicy } from "@/lib/policy-engine";
import type { RuleSuggestion, SuggestResponse } from "@/lib/types";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

interface CacheEntry {
  expiresAt: number;
  value: SuggestResponse;
}

const g = globalThis as unknown as { __cruxSuggestCache?: Map<string, CacheEntry> };
const cache: Map<string, CacheEntry> = (g.__cruxSuggestCache ??= new Map());

async function mapLimit<T, R>(
  items: T[],
  limit: number,
  fn: (item: T) => Promise<R>,
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (true) {
      const index = next;
      next += 1;
      if (index >= items.length) return;
      results[index] = await fn(items[index]);
    }
  });
  await Promise.all(workers);
  return results;
}

export async function POST(req: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return jsonError(400, "INVALID_JSON", "Request body must be valid JSON.");
  }
  const policy = sanitizePolicy(body?.policy);
  const cacheKey = JSON.stringify(policy);
  const hit = cache.get(cacheKey);
  if (hit && hit.expiresAt > Date.now()) {
    return Response.json(hit.value);
  }

  try {
    const radar = await buildRadarData();
    const candidates = pickSuggestionCandidates({
      theses: radar.theses,
      items: radar.items.map((item) => ({ assetId: item.asset.id, regime: item.regime })),
      policy,
      maxCandidates: 16,
    });

    const evaluated = await mapLimit(candidates, 5, async (candidate) => {
      try {
        const bundle = await buildInspectBundle(candidate.assetId, candidate.thesisId, {
          detailTtlMs: 60_000,
        });
        const summary = bundle.selectedThesis?.summary;
        if (!bundle.evidence || !summary || summary.id !== candidate.thesisId) return null;
        const gate = evaluatePolicyGate({ evidence: bundle.evidence, policy });
        if (gate.verdict !== "APPROVED") return null;
        const suggestion: RuleSuggestion = {
          assetId: candidate.assetId,
          symbol: bundle.asset.symbol,
          name: bundle.asset.name,
          thesisId: summary.id,
          side: summary.side,
          title: summary.title,
          regime: bundle.regime.regime,
          leadBackerName: bundle.evidence.leadBacker?.traderName ?? null,
          leadWinRatePct: bundle.evidence.leadPerformance?.winRatePercentage ?? null,
          leadSampleSize: bundle.evidence.leadPerformance?.positionsCount ?? null,
        };
        return suggestion;
      } catch {
        return null;
      }
    });

    // Candidates arrive in Centaur importance order and mapLimit preserves it.
    const suggestions = evaluated.filter((s): s is RuleSuggestion => s !== null);

    const value: SuggestResponse = {
      suggestions,
      evaluated: candidates.length,
      generatedAt: new Date().toISOString(),
    };

    cache.set(cacheKey, { expiresAt: Date.now() + 60_000, value });
    if (cache.size > 40) {
      const oldest = cache.keys().next().value;
      if (oldest !== undefined) cache.delete(oldest);
    }
    return Response.json(value);
  } catch (err) {
    return jsonError(502, "SUGGEST_FAILED", describeCentaurError(err));
  }
}
