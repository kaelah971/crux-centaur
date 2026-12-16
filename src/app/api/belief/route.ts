// Belief -> live thesis mapping. Accepts one plain-English sentence and ranks
// live Centaur theses against it with the deterministic belief engine.
// Context chips from onboarding (markets + narratives) act as a light prior.

import type { NextRequest } from "next/server";
import { matchThesesToBelief, type BeliefThesisDoc } from "@/lib/belief-engine";
import { describeCentaurError } from "@/lib/centaur";
import { buildRadarData } from "@/lib/hydrate";
import { jsonError } from "@/lib/http";
import { primarySignalLine } from "@/lib/thesis-view";
import type { AssetInfo, BeliefMatchItem, BeliefResponse } from "@/lib/types";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

interface CacheEntry {
  expiresAt: number;
  value: BeliefResponse;
}
const g = globalThis as unknown as { __cruxBeliefCache?: Map<string, CacheEntry> };
const cache: Map<string, CacheEntry> = (g.__cruxBeliefCache ??= new Map());

function cleanList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return Array.from(
    new Set(
      value
        .filter((v): v is string => typeof v === "string")
        .map((v) => v.trim().toLowerCase().slice(0, 40))
        .filter(Boolean)
        .slice(0, 12),
    ),
  );
}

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
    markets: cleanList(body?.markets),
    narratives: cleanList(body?.narratives),
  };

  const cacheKey = JSON.stringify({ premise: premise.toLowerCase(), context });
  const hit = cache.get(cacheKey);
  if (hit && hit.expiresAt > Date.now()) return Response.json(hit.value);

  try {
    const radar = await buildRadarData();
    const assets = new Map<number, AssetInfo>(
      Object.values(radar.assetMap).map((asset) => [asset.id, asset]),
    );
    const byAsset = new Map(radar.items.map((item) => [item.asset.id, item]));

    const docs: BeliefThesisDoc[] = [];
    for (const thesis of radar.theses) {
      if (typeof thesis.assetId !== "number") continue;
      const asset = assets.get(thesis.assetId);
      if (!asset) continue;
      docs.push({
        id: thesis.id,
        assetId: thesis.assetId,
        symbol: asset.symbol,
        assetName: asset.name,
        assetClass: asset.resolvedAssetClass ?? asset.assetClass ?? "",
        side: thesis.side,
        title: thesis.title,
        statement: thesis.statement,
        category: thesis.category ?? null,
        horizon: thesis.horizon ?? null,
        mustBeTrue: thesis.mustBeTrue ?? null,
        wrongIf: thesis.wrongIf ?? null,
        backerCount: thesis.backerCount,
        importance: thesis.importance,
        status: thesis.status,
      });
    }

    const result = matchThesesToBelief({ belief: premise, context, theses: docs });
    const matches: BeliefMatchItem[] = result.matches.map((m) => {
      const item = byAsset.get(m.doc.assetId);
      return {
        thesisId: m.doc.id,
        assetId: m.doc.assetId,
        symbol: m.doc.symbol,
        name: m.doc.assetName,
        side: m.doc.side,
        title: m.doc.title,
        statement: m.doc.statement,
        mustBeTrue: m.doc.mustBeTrue,
        wrongIf: m.doc.wrongIf,
        category: m.doc.category,
        horizon: m.doc.horizon,
        backerCount: m.doc.backerCount,
        importance: m.doc.importance,
        status: m.doc.status,
        topicId: m.topicId,
        regime: item?.regime.regime ?? null,
        signalLine: item ? primarySignalLine(item) : null,
        score: m.score,
        strength: m.strength,
        matchedTerms: m.matchedTerms,
      };
    });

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
