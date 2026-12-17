// Belief -> live thesis mapping. Accepts one plain-English sentence and ranks
// live Centaur theses against it with the deterministic belief engine.
// Context chips from onboarding (markets + narratives) act as a light prior.

import type { NextRequest } from "next/server";
import { matchThesesToBelief } from "@/lib/belief-engine";
import { beliefDocsFromRadar, beliefMatchesFromResult, cleanBeliefList } from "@/lib/belief-view";
import { describeCentaurError } from "@/lib/centaur";
import { buildRadarData } from "@/lib/hydrate";
import { jsonError } from "@/lib/http";
import type { BeliefResponse } from "@/lib/types";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

interface CacheEntry {
  expiresAt: number;
  value: BeliefResponse;
}
const g = globalThis as unknown as { __cruxBeliefCache?: Map<string, CacheEntry> };
const cache: Map<string, CacheEntry> = (g.__cruxBeliefCache ??= new Map());

export async function POST(req: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return jsonError(400, "INVALID_JSON", "Request body must be valid JSON.");
  }

  const premise = typeof body?.belief === "string" ? body.belief.trim().replace(/\s+/g, " ") : "";
  if (premise.length < 3) {
    return jsonError(422, "BELIEF_TOO_SHORT", "Write at least a few words about what you believe.");
  }
  if (premise.length > 400) {
    return jsonError(422, "BELIEF_TOO_LONG", "Keep the belief under 400 characters.");
  }
  const context = {
    markets: cleanBeliefList(body?.markets),
    narratives: cleanBeliefList(body?.narratives),
  };

  const cacheKey = JSON.stringify({ premise: premise.toLowerCase(), context });
  const hit = cache.get(cacheKey);
  if (hit && hit.expiresAt > Date.now()) return Response.json(hit.value);

  try {
    const radar = await buildRadarData();
    const docs = beliefDocsFromRadar(radar);
    const result = matchThesesToBelief({ belief: premise, context, theses: docs });
    const matches = beliefMatchesFromResult(radar, result);

    const value: BeliefResponse = {
      premise,
      matchedCount: result.matchedCount,
      evaluated: result.evaluated,
      matches,
      generatedAt: new Date().toISOString(),
    };
    cache.set(cacheKey, { expiresAt: Date.now() + 60_000, value });
    if (cache.size > 80) {
      const oldest = cache.keys().next().value;
      if (oldest !== undefined) cache.delete(oldest);
    }
    return Response.json(value);
  } catch (err) {
    return jsonError(502, "BELIEF_MATCH_FAILED", describeCentaurError(err));
  }
}
