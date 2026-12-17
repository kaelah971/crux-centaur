// Pure mapping helpers shared by /api/belief and the Guard belief → trade check.
// No network or React imports: turn a live radar snapshot into belief-engine docs
// and map matcher output back into UI/API view items.

import type { BeliefMatchResult, BeliefThesisDoc } from "./belief-engine";
import type { AssetInfo, BeliefMatchItem, RadarData } from "./types";
import { primarySignalLine } from "./thesis-view";

/** Trim, lowercase and cap a list of context chips (markets / narratives). */
export function cleanBeliefList(value: unknown): string[] {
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

export function beliefDocsFromRadar(radar: RadarData): BeliefThesisDoc[] {
  const assets = new Map<number, AssetInfo>(
    Object.values(radar.assetMap).map((asset) => [asset.id, asset]),
  );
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
  return docs;
}

export function beliefMatchesFromResult(
  radar: RadarData,
  result: BeliefMatchResult,
): BeliefMatchItem[] {
  const byAsset = new Map(radar.items.map((item) => [item.asset.id, item]));
  return result.matches.map((m) => {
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
}
