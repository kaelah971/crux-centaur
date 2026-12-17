// "Why do I still hold this?" — check the live Centaur reason behind an asset.
// Reads the asset's live thesis (or most recent ended one) and answers in plain English:
// is the reason alive, crowded, stale, ended — or is there no live reason at all?
// Plus: who's still in it (backers holding vs backed-only), live open interest, and the wrong-if.

import "server-only";
import { summarizePositions } from "./book-engine";
import { centaurGet, describeCentaurError } from "./centaur";
import { fmtUtcDate, signed } from "./format";
import { resolveGuardAsset } from "./guard";
import {
  buildInspectBundle,
  fetchAssetTheses,
  fetchAssetsByIds,
  fetchEndedTheses,
  fetchOpenPositions,
} from "./hydrate";
import { getLiveQuoteForAsset } from "./market";
import { computeTradeRead } from "./trade-read";
import type {
  AssetInfo,
  HoldingBackerView,
  HoldingCheckData,
  HoldingReadView,
  HoldingState,
  HoldingThesisView,
  ThesisSummary,
} from "./types";

export class HoldingInputError extends Error {
  readonly status: number;
  readonly code: string;
  constructor(message: string, code = "INVALID_INPUT", status = 422) {
    super(message);
    this.name = "HoldingInputError";
    this.status = status;
    this.code = code;
  }
}

function isDirectional(t: ThesisSummary): boolean {
  return t.kind === "standard" && (t.side === "long" || t.side === "short");
}

function endMs(t: ThesisSummary): number {
  const at = t.end?.at;
  const ms = at ? Date.parse(at) : NaN;
  return Number.isFinite(ms) ? ms : 0;
}

export async function buildHoldingCheck(input: {
  symbol?: string | null;
  assetId?: number | null;
}): Promise<HoldingCheckData> {
  const symRaw = String(input.symbol ?? "")
    .trim()
    .replace(/^\$/, "")
    .slice(0, 20);
  const target = await resolveGuardAsset({
    assetId: input.assetId ?? null,
    symbol: symRaw || null,
  });
  if (!target) {
    throw new HoldingInputError(
      `Unknown asset "${symRaw.slice(0, 16) || String(input.assetId ?? "")}". Try a ticker Centaur tracks, e.g. BTC, NVDA, COHR.`,
      "UNKNOWN_ASSET",
      404,
    );
  }

  const degraded: string[] = [];
  const assetId = target.assetId;

  const thesesPromise = fetchAssetTheses(assetId)
    .then((r) => r.data.theses ?? [])
    .catch(() => [] as ThesisSummary[]);
  const assetsPromise = fetchAssetsByIds([assetId]).catch(() => new Map<number, AssetInfo>());
  const positionsPromise = fetchOpenPositions([assetId], 200)
    .then((r) =>
      r ? summarizePositions(assetId, r.data.results ?? [], Boolean(r.data.meta?.hasMore)) : null,
    )
    .catch(() => null);

  const theses = await thesesPromise;
  const directional = theses.filter(isDirectional);
  const live =
    directional
      .filter((t) => !t.end && (t.status === "active" || t.status === "emerging"))
      .sort((a, b) => (b.importance ?? 0) - (a.importance ?? 0))[0] ?? null;

  let ended: ThesisSummary | null = null;
  if (!live) {
    ended = directional.filter((t) => t.end != null || t.status === "ended").sort((a, b) => endMs(b) - endMs(a))[0] ?? null;
    if (!ended) {
      try {
        const r = await centaurGet<{ theses?: ThesisSummary[] }>(
          `/assets/${assetId}/theses`,
          { state: "ended", limit: 8 },
          { ttlMs: 45_000 },
        );
        ended =
          (r.data.theses ?? [])
            .filter(isDirectional)
            .sort((a, b) => endMs(b) - endMs(a))[0] ?? null;
      } catch {
        // fall through to the global ended list
      }
    }
    if (!ended) {
      try {
        const g = (await fetchEndedTheses(50)).data.theses ?? [];
        ended =
          g
            .filter((t) => t.assetId === assetId && isDirectional(t))
            .sort((a, b) => endMs(b) - endMs(a))[0] ?? null;
      } catch {
        // leave ended null
      }
    }
  }

  const [positions, assets] = await Promise.all([positionsPromise, assetsPromise]);
  const info = assets.get(assetId);
  const assetInfo: AssetInfo = info ?? { id: assetId, name: target.name, symbol: target.symbol, slug: null };
  let quote: Awaited<ReturnType<typeof getLiveQuoteForAsset>> = null;
  try {
    quote = await getLiveQuoteForAsset(assetInfo);
  } catch {
    quote = null;
  }

  const base = {
    generatedAt: new Date().toISOString(),
    symbol: target.symbol,
    asset: {
      id: assetId,
      symbol: target.symbol,
      name: target.name,
      assetClass: assetInfo.resolvedAssetClass ?? assetInfo.assetClass ?? null,
    },
    livePrice: quote?.price ?? null,
    priceSource: quote?.source ?? null,
    changePct: quote?.changePct ?? null,
    positions,
    backers: [] as HoldingBackerView[],
    degraded,
  };

  /* ------------------------------- live thesis ------------------------------ */
  if (live) {
    let bundle: Awaited<ReturnType<typeof buildInspectBundle>> | null = null;
    try {
      bundle = await buildInspectBundle(assetId, live.id);
    } catch (err) {
      degraded.push(describeCentaurError(err));
    }
    const thesis = bundle?.selectedThesis?.summary ?? live;
    const signals = bundle?.signals ?? {};
    const regime = bundle?.regime ?? null;
    const read0 = computeTradeRead({ signals, side: thesis.side, chaseLimitPct: 8 });
    const backersRaw = bundle?.backers ?? [];
    const backersTotal = bundle?.selectedThesis?.detail?.backers?.total ?? thesis.backerCount ?? 0;
    const holdingCount = bundle?.holdingCount ?? null;
    const lead = backersRaw[0] ?? null;

    const thesisView: HoldingThesisView = {
      id: thesis.id,
      side: thesis.side,
      title: thesis.title,
      statement: thesis.statement,
      status: thesis.status,
      category: thesis.category ?? null,
      horizon: thesis.horizon ?? null,
      wrongIf: thesis.wrongIf ?? null,
      backerCount: backersTotal,
      holdingCount,
      leadName: lead?.traderName ?? null,
      leadWinRatePct: lead?.winRate30d ?? null,
      leadSample: lead?.scored30d ?? null,
      endedReason: null,
      endedAt: null,
      citations: 0,
      citation: null,
    };
    const readView: HoldingReadView = {
      driftHeadline: read0.driftHeadline,
      driftHint: read0.driftHint,
      driftPct: read0.driftPct,
      avgEntry: read0.avgEntry,
      driftTone: read0.driftTone,
      signalLine: read0.signalLine,
      openReturnPct: read0.openReturnPct,
    };

    const crowd = signals.crowdFade;
    const crowded = regime?.regime === "EXIT_LIQUIDITY_TRAP" && regime.trapSide === thesis.side;
    const stale = thesis.status === "stale";

    let state: HoldingState;
    let tone: HoldingCheckData["tone"];
    let headline: string;
    let body: string;
    if (crowded) {
      state = "CROWDED";
      tone = "warn";
      headline = "The reason is alive — but this is the crowded side.";
      body = `Centaur still tracks this thesis as ${thesis.status}, but the crowd is already crowded ${thesis.side.toUpperCase()}${
        crowd ? ` (${crowd.traderCount} traders, net ${signed(crowd.net, 0)})` : ""
      }. If you still hold, late exit risk is the point — the invalidation rule is what matters now.`;
    } else if (stale) {
      state = "STALE";
      tone = "warn";
      headline = "The reason is going quiet.";
      body = `Centaur marks this thesis stale — no recent backer voices. ${backersTotal} backer${
        backersTotal === 1 ? "" : "s"
      } behind it${holdingCount != null ? `, ${holdingCount} holding at last check` : ""}. Does your reason still hold?`;
    } else {
      state = "ALIVE";
      tone = "good";
      headline = "The reason is alive.";
      body = `${
        holdingCount != null
          ? `${holdingCount} of ${backersTotal}`
          : `${backersTotal}`
      } backer${backersTotal === 1 ? "" : "s"} ${
        holdingCount != null && holdingCount === 1 ? "is" : "are"
      } actually holding at last check. Centaur still tracks this thesis as ${thesis.status} — what would change your mind is written below.`;
    }

    return {
      ...base,
      livePrice: base.livePrice ?? read0.livePrice,
      priceSource: base.priceSource ?? (read0.livePrice != null ? "Centaur signal price" : null),
      state,
      tone,
      headline,
      body,
      thesis: thesisView,
      read: readView,
      backers: backersRaw.slice(0, 6).map((b) => ({
        traderId: b.traderId,
        traderName: b.traderName,
        handle: b.handle ?? null,
        holding: b.holding != null,
        winRate30d: b.winRate30d ?? null,
        scored30d: b.scored30d ?? null,
      })),
    };
  }

  /* ------------------------------ ended thesis ------------------------------ */
  if (ended) {
    const end = ended.end ?? null;
    const reason = end?.reason ?? "ended";
    const citations = end?.check?.citations ?? [];
    const reasonText = reason.replace(/_/g, " ");
    let tone: HoldingCheckData["tone"] = "mute";
    let headline = "The reason ended.";
    if (reason === "invalidated") {
      tone = "bad";
      headline = "The reason broke — thesis invalidated.";
    } else if (reason === "played_out" || reason === "target_hit") {
      tone = "good";
      headline = "The reason played out.";
    } else if (reason === "expired") {
      tone = "warn";
      headline = "The reason expired.";
    }
    const citation = citations[0] ?? null;
    const body = `Centaur ended this thesis on ${fmtUtcDate(end?.at)} (${reasonText}). If you still hold ${target.symbol}, your old reason is no longer tracked as live${
      citations.length
        ? ` — ${citations.length} citation${citations.length === 1 ? "" : "s"} on file`
        : ""
    }. What's your new reason?`;
    return {
      ...base,
      state: "ENDED",
      tone,
      headline,
      body,
      thesis: {
        id: ended.id,
        side: ended.side,
        title: ended.title,
        statement: ended.statement,
        status: ended.status,
        category: ended.category ?? null,
        horizon: ended.horizon ?? null,
        wrongIf: ended.wrongIf ?? null,
        backerCount: ended.backerCount ?? 0,
        holdingCount: null,
        leadName: null,
        leadWinRatePct: null,
        leadSample: null,
        endedReason: reason,
        endedAt: end?.at ?? null,
        citations: citations.length,
        citation: citation ? { title: citation.title, url: citation.url } : null,
      },
      read: null,
    };
  }

  /* -------------------------------- no thesis ------------------------------- */
  return {
    ...base,
    state: "NO_REASON",
    tone: "mute",
    headline: `No live reason on ${target.symbol} right now.`,
    body: `Centaur has no live structured thesis on ${target.symbol} right now, so CRUX won't invent one for you. If you still hold it, write down what must be true and what would prove it wrong — that's a reason you can actually check.`,
    thesis: null,
    read: null,
  };
}
