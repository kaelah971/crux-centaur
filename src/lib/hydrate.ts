// Server-side hydration: turns live Centaur API v2 reads into CRUX view models
// (radar, gatekeeper inspector bundle, thesis graveyard).

import "server-only";
import {
  CentaurApiError,
  centaurGet,
  describeCentaurError,
  type CentaurResult,
} from "./centaur";
import { classifyMarketRegime, pickEntryReference, REGIME_ORDER } from "./crux-engine";
import type {
  AssetInfo,
  AssetSignals,
  BackerRow,
  CrowdFadeRow,
  EarlyOpportunityRow,
  GateEvidence,
  GraveyardItem,
  InspectBundle,
  LeadPerformance,
  OpenPositionRow,
  RadarData,
  RadarItem,
  SmartMoneyRow,
  SpecialistIdeaRow,
  ThesisDetailData,
  ThesisSummary,
  TraderStatsRow,
  TrendingRow,
} from "./types";

const TTL = {
  signals: 15_000,
  theses: 30_000,
  assets: 300_000,
  stats: 300_000,
  ended: 45_000,
};

export const TRENDING_WINDOW_DAYS = 7;

/* ----------------------------- raw fetchers ----------------------------- */

export function fetchCrowdFade() {
  return centaurGet<{ results?: CrowdFadeRow[] }>("/signals/crowd-fade", {}, { ttlMs: TTL.signals });
}
export function fetchSmartMoney() {
  return centaurGet<{ results?: SmartMoneyRow[] }>("/signals/smart-money", {}, { ttlMs: TTL.signals });
}
export function fetchEarlyOpportunities() {
  return centaurGet<{ results?: EarlyOpportunityRow[] }>(
    "/signals/early-opportunities",
    {},
    { ttlMs: TTL.signals },
  );
}
export function fetchSpecialistIdeas() {
  return centaurGet<{ results?: SpecialistIdeaRow[] }>(
    "/signals/specialist-ideas",
    {},
    { ttlMs: TTL.signals },
  );
}
export function fetchTrending() {
  return centaurGet<{ results?: TrendingRow[] }>(
    "/signals/trending",
    { windowDays: TRENDING_WINDOW_DAYS, limit: 10 },
    { ttlMs: TTL.signals },
  );
}

export function fetchTopTheses(limit = 50) {
  return centaurGet<{ theses?: ThesisSummary[] }>("/theses", { limit }, { ttlMs: TTL.theses });
}

export function fetchEndedTheses(limit = 12) {
  return centaurGet<{ theses?: ThesisSummary[] }>(
    "/theses",
    { state: "ended", limit },
    { ttlMs: TTL.ended },
  );
}

export function fetchAssetTheses(assetId: number) {
  return centaurGet<{ assetId?: number; theses?: ThesisSummary[] }>(
    `/assets/${assetId}/theses`,
    { limit: 15 },
    { ttlMs: TTL.signals },
  );
}

export function fetchThesisDetail(thesisId: number, options: { ttlMs?: number } = {}) {
  return centaurGet<ThesisDetailData>(
    `/theses/${thesisId}`,
    { backerLimit: 50, limit: 1 },
    options.ttlMs ? { ttlMs: options.ttlMs } : { noCache: true },
  );
}

export async function fetchTraderStats(
  traderIds: number[],
  options: { noCache?: boolean } = {},
): Promise<CentaurResult<{ results: TraderStatsRow[] }> | null> {
  const ids = Array.from(new Set(traderIds.filter((n) => Number.isInteger(n) && n > 0)));
  if (ids.length === 0) return null;
  return centaurGet<{ results: TraderStatsRow[] }>(
    "/traders/stats",
    { traderIds: ids.join(",") },
    options.noCache ? { noCache: true } : { ttlMs: TTL.stats },
  );
}

/** Currently open positions for a set of assets (Centaur GET /v2/positions/open). */
export function fetchOpenPositions(assetIds: number[], limit = 200) {
  const ids = Array.from(new Set(assetIds.filter((n) => Number.isInteger(n) && n > 0)));
  if (ids.length === 0) return Promise.resolve(null);
  return centaurGet<{
    results?: OpenPositionRow[];
    meta?: { hasMore?: boolean; nextCursor?: string | null; serverTime?: string };
  }>("/positions/open", { assetIds: ids.join(","), limit }, { ttlMs: 25_000 });
}

/* ------------------------------- helpers -------------------------------- */

function fallbackAsset(id: number): AssetInfo {
  return { id, name: `Asset #${id}`, symbol: `#${id}`, slug: null };
}

export async function fetchAssetsByIds(ids: number[]): Promise<Map<number, AssetInfo>> {
  const unique = Array.from(new Set(ids.filter((n) => Number.isInteger(n) && n > 0)));
  const map = new Map<number, AssetInfo>();
  const chunkSize = 100;
  for (let i = 0; i < unique.length; i += chunkSize) {
    const chunk = unique.slice(i, i + chunkSize);
    try {
      const res = await centaurGet<{ results?: AssetInfo[] }>(
        "/assets",
        { assetIds: chunk.join(","), limit: 200 },
        { ttlMs: TTL.assets },
      );
      for (const asset of res.data.results ?? []) {
        map.set(asset.id, {
          id: asset.id,
          name: asset.name,
          symbol: asset.symbol,
          slug: asset.slug ?? null,
          assetClass: asset.assetClass,
          resolvedAssetClass: asset.resolvedAssetClass,
        });
      }
    } catch {
      // Fall through to synthetic symbols for this chunk.
    }
  }
  for (const id of unique) {
    if (!map.has(id)) map.set(id, fallbackAsset(id));
  }
  return map;
}

function unwrapList<R, T>(
  res: PromiseSettledResult<CentaurResult<R>>,
  source: string,
  degraded: { source: string; message: string }[],
  pick: (data: R) => T[] | undefined,
): T[] {
  if (res.status === "fulfilled") {
    const list = pick(res.value.data);
    if (Array.isArray(list)) return list;
    degraded.push({ source, message: "Malformed response (expected a list)." });
    return [];
  }
  degraded.push({ source, message: describeCentaurError(res.reason) });
  return [];
}

function signalsFromResults(
  cfRows: CrowdFadeRow[],
  smRows: SmartMoneyRow[],
  eoRows: EarlyOpportunityRow[],
  siRows: SpecialistIdeaRow[],
  trRows: TrendingRow[],
): Map<number, AssetSignals> {
  const map = new Map<number, AssetSignals>();
  const ensure = (assetId: number): AssetSignals => {
    let s = map.get(assetId);
    if (!s) {
      s = {};
      map.set(assetId, s);
    }
    return s;
  };
  for (const row of cfRows) if (row?.assetId != null) ensure(row.assetId).crowdFade = row;
  for (const row of smRows) if (row?.assetId != null) ensure(row.assetId).smartMoney = row;
  for (const row of eoRows) if (row?.assetId != null) ensure(row.assetId).earlyOpportunity = row;
  for (const row of siRows) if (row?.assetId != null) ensure(row.assetId).specialistIdea = row;
  for (const row of trRows) if (row?.assetId != null) ensure(row.assetId).trending = row;
  return map;
}

/* -------------------------------- radar ---------------------------------- */

export async function buildRadarData(): Promise<RadarData> {
  const degraded: { source: string; message: string }[] = [];
  const settled = await Promise.allSettled([
    fetchCrowdFade(),
    fetchSmartMoney(),
    fetchEarlyOpportunities(),
    fetchSpecialistIdeas(),
    fetchTrending(),
    fetchTopTheses(50),
  ]);

  const cfRows = unwrapList(settled[0], "Crowd Fade", degraded, (d) => d.results);
  const smRows = unwrapList(settled[1], "Smart Money vs Crowd", degraded, (d) => d.results);
  const eoRows = unwrapList(settled[2], "Early Opportunities", degraded, (d) => d.results);
  const siRows = unwrapList(settled[3], "Specialist Ideas", degraded, (d) => d.results);
  const trRows = unwrapList(settled[4], "Trending", degraded, (d) => d.results);
  const theses = unwrapList(settled[5], "Theses", degraded, (d) => d.theses);

  const signalMap = signalsFromResults(cfRows, smRows, eoRows, siRows, trRows);

  const thesesByAsset = new Map<number, ThesisSummary[]>();
  for (const thesis of theses) {
    if (typeof thesis.assetId !== "number") continue;
    const list = thesesByAsset.get(thesis.assetId) ?? [];
    list.push(thesis);
    thesesByAsset.set(thesis.assetId, list);
    if (!signalMap.has(thesis.assetId)) signalMap.set(thesis.assetId, {});
  }

  const assetMap = await fetchAssetsByIds(Array.from(signalMap.keys()));

  const items: RadarItem[] = [];
  for (const [assetId, signals] of signalMap) {
    const asset = assetMap.get(assetId) ?? fallbackAsset(assetId);
    const regime = classifyMarketRegime({
      assetId,
      symbol: asset.symbol,
      name: asset.name,
      signals,
    });
    const assetTheses = thesesByAsset.get(assetId) ?? [];
    const top = assetTheses[0] ?? null;
    items.push({
      asset,
      regime,
      signals,
      thesisCount: assetTheses.length,
      topThesis: top
        ? {
            id: top.id,
            side: top.side,
            title: top.title,
            status: top.status,
            importance: top.importance,
            backerCount: top.backerCount,
            hasDebate: Boolean(top.debate),
          }
        : null,
    });
  }

  items.sort((a, b) => {
    const byRegime = REGIME_ORDER[a.regime.regime] - REGIME_ORDER[b.regime.regime];
    if (byRegime !== 0) return byRegime;
    if (b.regime.strength !== a.regime.strength) return b.regime.strength - a.regime.strength;
    return a.asset.symbol.localeCompare(b.asset.symbol);
  });

  const assetRecord: Record<string, AssetInfo> = {};
  for (const [id, asset] of assetMap) assetRecord[String(id)] = asset;

  return {
    generatedAt: new Date().toISOString(),
    items,
    theses,
    assetMap: assetRecord,
    degraded,
    windows: { trendingWindowDays: TRENDING_WINDOW_DAYS },
    universe: {
      signalsLoaded: cfRows.length + smRows.length + eoRows.length + siRows.length + trRows.length,
      thesesLoaded: theses.length,
    },
  };
}

/* ------------------------------- inspector -------------------------------- */

function pickDefaultThesis(theses: ThesisSummary[]): ThesisSummary | null {
  const standard = theses.filter(
    (t) => t.kind === "standard" && (t.side === "long" || t.side === "short"),
  );
  const live = standard.filter(
    (t) => !t.end && (t.status === "active" || t.status === "emerging"),
  );
  const pool = live.length > 0 ? live : standard.length > 0 ? standard : theses;
  return pool[0] ?? null;
}

function toLeadPerformance(row: TraderStatsRow | undefined): LeadPerformance | null {
  const p = row?.summary?.timeBasedPerformances?.["30D"];
  if (!p) return null;
  return {
    window: "30D",
    winRatePercentage: typeof p.winRatePercentage === "number" ? p.winRatePercentage : null,
    positionsCount: typeof p.positionsCount === "number" ? p.positionsCount : 0,
    sampledPositionsCount: p.coverage?.sampledPositionsCount ?? null,
    sharpeRatio: typeof p.sharpeRatio === "number" ? p.sharpeRatio : null,
    medianReturnPercentage:
      typeof p.medianReturnPercentage === "number" ? p.medianReturnPercentage : null,
  };
}

export async function buildInspectBundle(
  assetId: number,
  thesisId?: number | null,
  options: { detailTtlMs?: number } = {},
): Promise<InspectBundle> {
  if (!Number.isInteger(assetId) || assetId <= 0) {
    throw new CentaurApiError({ message: "assetId must be a positive integer.", status: 400, code: "INVALID_ASSET_ID" });
  }
  const wantedThesisId =
    typeof thesisId === "number" && Number.isInteger(thesisId) && thesisId > 0 ? thesisId : null;

  const requestIds: Record<string, string | null> = {};
  const settled = await Promise.allSettled([
    fetchCrowdFade(),
    fetchSmartMoney(),
    fetchEarlyOpportunities(),
    fetchSpecialistIdeas(),
    fetchTrending(),
    fetchAssetTheses(assetId),
    fetchAssetsByIds([assetId]),
  ]);

  const listOf = <R, T>(res: PromiseSettledResult<CentaurResult<R>>, pick: (d: R) => T[] | undefined): T[] =>
    res.status === "fulfilled" ? (pick(res.value.data) ?? []) : [];

  const cfRows = listOf(settled[0], (d) => d.results);
  const smRows = listOf(settled[1], (d) => d.results);
  const eoRows = listOf(settled[2], (d) => d.results);
  const siRows = listOf(settled[3], (d) => d.results);
  const trRows = listOf(settled[4], (d) => d.results);
  if (settled[1].status === "fulfilled") requestIds.signals = settled[1].value.requestId;

  let theses: ThesisSummary[] =
    settled[5].status === "fulfilled" ? (settled[5].value.data.theses ?? []) : [];
  if (settled[5].status === "fulfilled") requestIds.assetTheses = settled[5].value.requestId;
  theses = theses.map((t) => ({ ...t, assetId: t.assetId ?? assetId }));

  const asset: AssetInfo =
    (settled[6].status === "fulfilled" ? settled[6].value.get(assetId) : undefined) ??
    fallbackAsset(assetId);

  const allSignals = signalsFromResults(cfRows, smRows, eoRows, siRows, trRows);
  const signals: AssetSignals = allSignals.get(assetId) ?? {};
  const regime = classifyMarketRegime({
    assetId,
    symbol: asset.symbol,
    name: asset.name,
    signals,
  });

  // Resolve the selected thesis (requested id, or the highest-ranked live standard thesis).
  let selected: ThesisSummary | null = null;
  let prefetchedDetail: CentaurResult<ThesisDetailData> | null = null;

  if (wantedThesisId !== null) {
    selected = theses.find((t) => t.id === wantedThesisId) ?? null;
    if (!selected) {
      try {
        prefetchedDetail = await fetchThesisDetail(wantedThesisId, { ttlMs: options.detailTtlMs });
        requestIds.thesisDetail = prefetchedDetail.requestId;
        if (prefetchedDetail.data.thesis) {
          selected = { ...prefetchedDetail.data.thesis, assetId: prefetchedDetail.data.thesis.assetId ?? assetId };
          theses = [selected, ...theses];
        }
      } catch {
        selected = null;
      }
    }
  } else {
    selected = pickDefaultThesis(theses);
  }

  let detail: ThesisDetailData | null = null;
  let thesisSummary: ThesisSummary | null = selected;
  let backers: BackerRow[] = [];
  let holdingCount = 0;
  let evidence: GateEvidence | null = null;
  let debateCounterpart: {
    id: number;
    title: string;
    side: string;
    status: string;
    importance: number;
    backerCount: number;
  } | null = null;

  if (selected) {
    try {
      let detailRes: CentaurResult<ThesisDetailData>;
      if (prefetchedDetail) {
        detailRes = prefetchedDetail;
      } else {
        detailRes = await fetchThesisDetail(selected.id, { ttlMs: options.detailTtlMs });
        requestIds.thesisDetail = detailRes.requestId;
      }
      detail = detailRes.data;
      if (detail.thesis) {
        thesisSummary = {
          ...detail.thesis,
          assetId: detail.thesis.assetId ?? selected.assetId ?? assetId,
        };
        // Keep the switcher list in sync with the freshest snapshot.
        theses = theses.map((t) => (t.id === thesisSummary!.id ? { ...t, ...thesisSummary! } : t));
      }
      const summary: ThesisSummary = thesisSummary ?? selected;
      thesisSummary = summary;

      const items = detail.backers?.items ?? [];
      holdingCount = items.filter((b) => b.holding != null).length;

      let statsMap = new Map<number, TraderStatsRow>();
      try {
        const statsRes = await fetchTraderStats(items.map((b) => b.traderId));
        if (statsRes) {
          requestIds.traderStats = statsRes.requestId;
          statsMap = new Map((statsRes.data.results ?? []).map((r) => [r.traderId, r]));
        }
      } catch {
        // Backer track records unavailable; the gate will treat the lead as unverified.
      }

      backers = items.map((b) => {
        const row = statsMap.get(b.traderId);
        const p = row?.summary?.timeBasedPerformances?.["30D"];
        return {
          traderId: b.traderId,
          traderName: b.traderName,
          weight: b.weight,
          counts: b.counts,
          holding: b.holding ?? null,
          lastVoicedAt: b.lastVoicedAt ?? null,
          reasonsTotal: b.reasonsTotal ?? b.reasons?.length ?? 0,
          handle: row?.source?.handle ?? null,
          profileUrl: row?.source?.profileUrl ?? null,
          winRate30d: typeof p?.winRatePercentage === "number" ? p.winRatePercentage : null,
          scored30d: typeof p?.positionsCount === "number" ? p.positionsCount : null,
          sampled30d: p?.coverage?.sampledPositionsCount ?? null,
          sharpe30d: typeof p?.sharpeRatio === "number" ? p.sharpeRatio : null,
        };
      });

      const lead = items[0] ?? null;
      const leadPerf = lead ? toLeadPerformance(statsMap.get(lead.traderId)) : null;
      const entryReference = pickEntryReference(signals);

      evidence = {
        asset,
        regime,
        thesis: summary,
        leadBacker: lead
          ? {
              traderId: lead.traderId,
              traderName: lead.traderName,
              weight: lead.weight,
              holding: lead.holding ?? null,
            }
          : null,
        leadPerformance: leadPerf,
        entryReference,
      };

      // Bull-vs-bear debate counterpart (same asset, opposing thesis).
      const counterpartId = summary.debate?.counterpartIds?.[0];
      if (typeof counterpartId === "number") {
        const local = theses.find((t) => t.id === counterpartId) ?? null;
        if (local) {
          debateCounterpart = {
            id: local.id,
            title: local.title,
            side: local.side,
            status: local.status,
            importance: local.importance,
            backerCount: local.backerCount,
          };
        } else {
          try {
            const cp = await centaurGet<ThesisDetailData>(
              `/theses/${counterpartId}`,
              { backerLimit: 1, limit: 1 },
              { ttlMs: TTL.theses },
            );
            const cpThesis = cp.data.thesis;
            if (cpThesis) {
              debateCounterpart = {
                id: cpThesis.id,
                title: cpThesis.title,
                side: cpThesis.side,
                status: cpThesis.status,
                importance: cpThesis.importance,
                backerCount: cpThesis.backerCount,
              };
            }
          } catch {
            // Counterpart unavailable; carry on without it.
          }
        }
      }
    } catch {
      // Detail read failed (e.g. hidden thesis). Show the thesis summary without backers.
      detail = null;
    }
  }

  return {
    generatedAt: new Date().toISOString(),
    asset,
    regime,
    signals,
    theses,
    selectedThesis: thesisSummary
      ? { summary: thesisSummary, detail, debateCounterpart }
      : null,
    backers,
    holdingCount,
    evidence,
    requestIds,
  };
}

/* ------------------------------ graveyard --------------------------------- */

export async function buildGraveyard(limit = 9): Promise<{ items: GraveyardItem[]; error: string | null }> {
  try {
    const res = await fetchEndedTheses(limit);
    const theses = res.data.theses ?? [];
    const assetMap = await fetchAssetsByIds(
      theses.map((t) => t.assetId).filter((id): id is number => typeof id === "number"),
    );
    const items = theses.map((thesis) => ({
      thesis,
      asset: (thesis.assetId != null ? assetMap.get(thesis.assetId) : undefined) ?? fallbackAsset(thesis.assetId ?? 0),
    }));
    return { items, error: null };
  } catch (err) {
    return { items: [], error: describeCentaurError(err) };
  }
}
