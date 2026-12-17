"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  RefreshCw,
  Search,
  SearchX,
  SlidersHorizontal,
  X,
} from "lucide-react";
import type {
  AssetSignals,
  InspectBundle,
  MarketRegime,
  RadarData,
  RadarItem,
  RuleSuggestion,
  SuggestResponse,
  ThesisSummary,
} from "@/lib/types";
import { fmtPct, fmtUtcTime, signed } from "@/lib/format";
import { rulesLabel, rulesSummary, useRules } from "@/lib/rules-store";
import { InspectorSheet } from "./InspectorSheet";
import {
  REGIMES,
  RegimePill,
  SideBadge,
  TickerTile,
  cx,
  filterPill,
  segButton,
} from "./ui";

interface Selection {
  assetId: number;
  thesisId: number | null;
}

interface RadarClientProps {
  initialData: RadarData;
  initialAssetId?: number | null;
  initialThesisId?: number | null;
  initialFilter?: string | null;
}

type RegimeFilter = "ALL" | MarketRegime;
type Tab = "signals" | "theses";

const FILTER_ORDER: MarketRegime[] = [
  "EXIT_LIQUIDITY_TRAP",
  "STEALTH_ALPHA",
  "CROWDED_MOMENTUM",
  "NEUTRAL_DISCOVERY",
];

const FILTER_LABEL: Record<MarketRegime, string> = {
  EXIT_LIQUIDITY_TRAP: "Crowded",
  STEALTH_ALPHA: "Stealth Alpha",
  CROWDED_MOMENTUM: "Momentum",
  NEUTRAL_DISCOVERY: "Neutral",
};

const FILTER_PARAM: Record<string, RegimeFilter> = {
  trap: "EXIT_LIQUIDITY_TRAP",
  traps: "EXIT_LIQUIDITY_TRAP",
  stealth: "STEALTH_ALPHA",
  momentum: "CROWDED_MOMENTUM",
  neutral: "NEUTRAL_DISCOVERY",
};

function metricLine(signals: AssetSignals): string | null {
  const { crowdFade: cf, smartMoney: sm, earlyOpportunity: eo, specialistIdea: si, trending: tr } =
    signals;
  if (cf) return `Crowd ${cf.direction} · net ${signed(cf.net, 0)} · ${cf.traderCount} traders`;
  if (sm) {
    return `Leaders ${sm.smart.direction} ${sm.smart.longs}L/${sm.smart.shorts}S vs crowd ${sm.crowd.direction} ${sm.crowd.longs}L/${sm.crowd.shorts}S · gap ${sm.gap.toFixed(2)}`;
  }
  if (eo) return `Early ${eo.direction} · ${fmtPct(eo.movementPercent, 1)} move · ${eo.traderCount} traders`;
  if (si) return `Specialists ${si.direction} · ${si.specialists.length} · ${si.traderCount} holders`;
  if (tr) return `Trending ${tr.direction} · ${tr.countBefore}→${tr.traderCount} · Δ ${signed(tr.delta, 0)}`;
  return null;
}

export function RadarClient({
  initialData,
  initialAssetId,
  initialThesisId,
  initialFilter,
}: RadarClientProps) {
  const router = useRouter();
  const [data, setData] = useState<RadarData>(initialData);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [tab, setTab] = useState<Tab>("signals");
  const [filter, setFilter] = useState<RegimeFilter>(
    initialFilter ? (FILTER_PARAM[initialFilter.toLowerCase()] ?? "ALL") : "ALL",
  );
  const [query, setQuery] = useState("");

  // The trader's saved rules (localStorage memory) drive verdicts + "Matched to your rules".
  const { policy, presetId } = useRules();
  const rulesKey = JSON.stringify(policy);
  const [suggestState, setSuggestState] = useState<{
    key: string;
    data?: SuggestResponse;
    error?: boolean;
  } | null>(null);

  const [selected, setSelected] = useState<Selection | null>(() =>
    initialAssetId ? { assetId: initialAssetId, thesisId: initialThesisId ?? null } : null,
  );
  const [session, setSession] = useState(0);
  const [reloadTick, setReloadTick] = useState(0);
  const [inspectState, setInspectState] = useState<{
    key: string;
    bundle?: InspectBundle;
    error?: string;
  } | null>(null);

  const requestKey = selected
    ? `${selected.assetId}:${selected.thesisId ?? "auto"}:${reloadTick}`
    : null;
  const matching =
    inspectState !== null && requestKey !== null && inspectState.key === requestKey
      ? inspectState
      : null;
  const inspect = matching?.bundle ?? null;
  const inspectError = matching?.error ?? null;
  const inspectLoading = requestKey !== null && matching === null;
  // Keep showing the previous thesis of the same asset while the next one loads.
  const staleForSameAsset =
    !matching && inspectState?.bundle && selected && inspectState.bundle.asset.id === selected.assetId
      ? inspectState.bundle
      : null;
  const sheetBundle = inspect ?? staleForSameAsset;

  /* -------- fetch inspector bundle whenever the selection changes -------- */
  useEffect(() => {
    if (!selected || !requestKey) return;
    const controller = new AbortController();
    const qs = new URLSearchParams({ assetId: String(selected.assetId) });
    if (selected.thesisId) qs.set("thesisId", String(selected.thesisId));
    fetch(`/api/inspect?${qs.toString()}`, { signal: controller.signal, cache: "no-store" })
      .then(async (res) => {
        const json = await res.json().catch(() => null);
        if (!res.ok) throw new Error(json?.error?.message ?? `Failed to load setup (HTTP ${res.status})`);
        return json as InspectBundle;
      })
      .then((bundle) => setInspectState({ key: requestKey, bundle }))
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setInspectState({
          key: requestKey,
          error: err instanceof Error ? err.message : "Failed to load setup",
        });
      });
    return () => controller.abort();
  }, [selected, requestKey]);

  /* -------- suggestions matched to the trader's saved rules -------- */
  const suggestKey = `${rulesKey}|${data.generatedAt}`;
  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();
    fetch("/api/suggest", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ policy: JSON.parse(rulesKey) }),
      signal: controller.signal,
      cache: "no-store",
    })
      .then(async (res) => {
        const json = await res.json().catch(() => null);
        if (!res.ok) throw new Error(json?.error?.message ?? `Suggest failed (HTTP ${res.status})`);
        return json as SuggestResponse;
      })
      .then((result) => {
        if (!cancelled) setSuggestState({ key: suggestKey, data: result });
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        if (!cancelled) setSuggestState({ key: suggestKey, error: true });
      });
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [suggestKey, rulesKey]);

  const suggestRes = suggestState !== null && suggestState.key === suggestKey ? suggestState : null;
  const suggestions = suggestRes?.data ?? null;
  const suggestLoading = suggestRes === null;
  const suggestError = suggestRes?.error === true;

  /* -------- keep the URL shareable while the sheet is open -------- */
  useEffect(() => {
    if (!selected) return;
    const url = new URL(window.location.href);
    url.searchParams.set("asset", String(selected.assetId));
    if (selected.thesisId) url.searchParams.set("thesis", String(selected.thesisId));
    else url.searchParams.delete("thesis");
    window.history.replaceState(null, "", `${url.pathname}?${url.searchParams.toString()}`);
  }, [selected]);

  const counts = useMemo(() => {
    const c: Record<MarketRegime, number> = {
      EXIT_LIQUIDITY_TRAP: 0,
      STEALTH_ALPHA: 0,
      CROWDED_MOMENTUM: 0,
      NEUTRAL_DISCOVERY: 0,
    };
    for (const item of data.items) c[item.regime.regime] += 1;
    return c;
  }, [data.items]);

  const regimeByAsset = useMemo(() => {
    const m = new Map<number, RadarItem["regime"]>();
    for (const item of data.items) m.set(item.asset.id, item.regime);
    return m;
  }, [data.items]);

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    return data.items.filter((i) => {
      if (filter !== "ALL" && i.regime.regime !== filter) return false;
      if (!q) return true;
      return (
        i.asset.symbol.toLowerCase().includes(q) || i.asset.name.toLowerCase().includes(q)
      );
    });
  }, [data.items, filter, query]);

  const filteredTheses = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return data.theses;
    return data.theses.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        String(data.assetMap[String(t.assetId ?? "")]?.symbol ?? "").toLowerCase().includes(q),
    );
  }, [data.theses, data.assetMap, query]);

  const openItem = useCallback((item: RadarItem) => {
    setSession((s) => s + 1);
    setSelected({ assetId: item.asset.id, thesisId: item.topThesis?.id ?? null });
  }, []);

  const openThesisRow = useCallback((thesis: ThesisSummary) => {
    if (typeof thesis.assetId !== "number") return;
    setSession((s) => s + 1);
    setSelected({ assetId: thesis.assetId, thesisId: thesis.id });
  }, []);

  const openSuggestion = useCallback((suggestion: RuleSuggestion) => {
    setSession((s) => s + 1);
    setSelected({ assetId: suggestion.assetId, thesisId: suggestion.thesisId });
  }, []);

  const closeSheet = useCallback(() => {
    setSelected(null);
    const url = new URL(window.location.href);
    url.searchParams.delete("asset");
    url.searchParams.delete("thesis");
    window.history.replaceState(null, "", `${url.pathname}${url.search ? `?${url.searchParams}` : ""}`);
  }, []);

  async function refreshRadar() {
    setRefreshing(true);
    setError(null);
    try {
      const res = await fetch("/api/radar", { cache: "no-store" });
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error?.message ?? `Refresh failed (HTTP ${res.status})`);
      setData(json as RadarData);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Refresh failed");
    } finally {
      setRefreshing(false);
    }
  }

  return (
    <main className="mx-auto max-w-[1180px] px-4 pb-10 pt-4 sm:px-6 lg:px-8 lg:pt-8">
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-[28px] font-bold tracking-tight text-fg sm:text-[32px]">
            Divergence Radar
          </h1>
          <p className="mt-1 text-[13px] text-mute">
            Crowd vs leaders, live · snapshot {fmtUtcTime(data.generatedAt)}
          </p>
        </div>
        <button
          type="button"
          onClick={refreshRadar}
          disabled={refreshing}
          aria-label="Refresh live data"
          title="Refresh live data"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-fg shadow-soft transition hover:bg-[#faf9fd] active:scale-95 disabled:opacity-60"
        >
          <RefreshCw className={cx("h-[18px] w-[18px]", refreshing && "animate-spin")} />
        </button>
      </div>

      {/* Saved rules */}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-[11.5px] font-semibold text-[#4f3ef0] shadow-soft">
          <SlidersHorizontal className="h-3.5 w-3.5" /> Your rules: {rulesLabel(presetId)}
        </span>
        <span className="hidden text-[11.5px] text-mute sm:inline">{rulesSummary(policy)}</span>
      </div>

      {/* Search pill */}
      <label className="mt-4 flex h-12 items-center gap-2.5 rounded-full bg-white px-4 shadow-soft transition focus-within:ring-2 focus-within:ring-[#5b48f5]/20">
        <Search className="h-[18px] w-[18px] shrink-0 text-mute" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={tab === "signals" ? "Search ticker or name" : "Search theses or tickers"}
          aria-label="Search radar"
          className="w-full bg-transparent text-[14px] text-fg outline-none placeholder:text-mute"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery("")}
            aria-label="Clear search"
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#f1eff8] text-mute transition hover:text-fg"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </label>

      {/* Tabs + filters */}
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <div className="flex rounded-full bg-[#e9e6f2] p-1">
          <button
            type="button"
            onClick={() => setTab("signals")}
            aria-pressed={tab === "signals"}
            className={cx("px-5", segButton(tab === "signals"))}
          >
            Signals <span className="font-mono text-[10.5px] opacity-60">{data.items.length}</span>
          </button>
          <button
            type="button"
            onClick={() => setTab("theses")}
            aria-pressed={tab === "theses"}
            className={cx("px-5", segButton(tab === "theses"))}
          >
            Live theses <span className="font-mono text-[10.5px] opacity-60">{data.theses.length}</span>
          </button>
        </div>
        <span className="ml-auto hidden text-[12px] text-mute lg:inline">
          {tab === "signals"
            ? `${counts.EXIT_LIQUIDITY_TRAP} crowded · ${counts.STEALTH_ALPHA} stealth · ${counts.CROWDED_MOMENTUM} momentum · ${counts.NEUTRAL_DISCOVERY} neutral`
            : "Ranked by Centaur importance"}
        </span>
      </div>

      {tab === "signals" && (
        <div className="no-scrollbar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1 sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0">
          <button
            type="button"
            onClick={() => setFilter("ALL")}
            aria-pressed={filter === "ALL"}
            className={filterPill(filter === "ALL")}
          >
            All <span className="font-mono text-[10.5px] opacity-60">{data.items.length}</span>
          </button>
          {FILTER_ORDER.map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setFilter(r)}
              aria-pressed={filter === r}
              className={filterPill(filter === r)}
            >
              {FILTER_LABEL[r]}
              <span className="font-mono text-[10.5px] opacity-60">{counts[r]}</span>
            </button>
          ))}
        </div>
      )}

      {/* Notices */}
      {data.degraded.length > 0 && (
        <div className="mt-3 flex items-start gap-2 rounded-[18px] bg-[#dd8b05]/[0.1] px-3.5 py-3 text-[12px] text-[#9a6603]">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            Partial data — {data.degraded.map((d) => `${d.source}: ${d.message}`).join(" · ")}
          </span>
        </div>
      )}
      {error && (
        <div className="mt-3 flex items-start gap-2 rounded-[18px] bg-[#ef4468]/[0.08] px-3.5 py-3 text-[12px] text-[#b8324f]">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span className="flex-1">{error}</span>
          <button type="button" onClick={refreshRadar} className="font-semibold underline">
            Retry
          </button>
        </div>
      )}

      {/* Matched to your saved rules */}
      {tab === "signals" && filter === "ALL" && !query.trim() && (
        <section className="mt-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2 px-0.5">
            <h2 className="font-display text-[21px] font-semibold tracking-tight text-fg">
              Matched to your rules
            </h2>
            <span className="text-[12px] text-mute">
              {rulesLabel(presetId)} ·{" "}
              {suggestLoading
                ? "checking live theses…"
                : `${suggestions?.suggestions.length ?? 0} passing now`}
            </span>
          </div>

          {suggestLoading ? (
            <div className="no-scrollbar -mx-4 mt-3 flex gap-3 overflow-x-auto px-4 pb-2 sm:-mx-6 sm:px-6 lg:mx-0 lg:grid lg:grid-cols-3 lg:px-0">
              {[0, 1, 2].map((i) => (
                <div
                  key={i}
                  className="h-[148px] w-[264px] shrink-0 animate-pulse rounded-[24px] bg-white shadow-soft lg:w-auto"
                />
              ))}
            </div>
          ) : suggestions && suggestions.suggestions.length > 0 ? (
            <div className="no-scrollbar -mx-4 mt-3 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 sm:-mx-6 sm:px-6 lg:mx-0 lg:grid lg:grid-cols-3 lg:overflow-visible lg:px-0">
              {suggestions.suggestions.map((s) => (
                <button
                  key={`${s.assetId}:${s.thesisId}`}
                  type="button"
                  onClick={() => openSuggestion(s)}
                  className="flex w-[264px] shrink-0 snap-start flex-col rounded-[24px] bg-white p-4 text-left shadow-soft transition hover:bg-[#fdfdff] active:scale-[0.98] lg:w-auto"
                >
                  <span className="flex items-center gap-2.5">
                    <TickerTile symbol={s.symbol} size="sm" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-display text-[14.5px] font-bold tracking-tight text-fg">
                        {s.symbol}
                      </span>
                      <span className="block truncate text-[11.5px] text-mute">{s.name}</span>
                    </span>
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#0fa875]/[0.11] px-2.5 py-1 text-[11px] font-semibold leading-none text-[#0a9468]">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Passes
                    </span>
                  </span>
                  <span className="mt-2.5 line-clamp-2 min-h-[36px] text-[13px] font-medium leading-snug text-fg">
                    {s.title}
                  </span>
                  <span className="mt-3 flex items-center justify-between gap-2">
                    <span className="truncate text-[11.5px] text-mute">
                      {s.leadBackerName ? `Lead ${s.leadBackerName}` : "Live thesis"}
                      {s.leadWinRatePct != null && s.leadSampleSize != null
                        ? ` · ${s.leadWinRatePct.toFixed(1)}% / ${s.leadSampleSize}`
                        : ""}
                    </span>
                    <span className="inline-flex shrink-0 items-center gap-0.5 text-[12.5px] font-semibold text-[#4f3ef0]">
                      Inspect <ChevronRight className="h-3.5 w-3.5" />
                    </span>
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <div className="mt-3 rounded-[22px] bg-white p-4 text-[13px] leading-relaxed text-[#5e5b71] shadow-soft">
              {suggestError ? (
                "Could not check your rules right now — the full radar below still works."
              ) : (
                <>
                  No live thesis passes your saved rules right now. Open any{" "}
                  <span className="font-semibold text-fg">Gate</span> tab to loosen a threshold, or
                  try the Explorer preset.
                </>
              )}
            </div>
          )}
        </section>
      )}

      {/* Signals list */}
      {tab === "signals" ? (
        filteredItems.length === 0 ? (
          <div className="mt-4 rounded-[26px] bg-white px-6 py-12 text-center shadow-soft">
            <SearchX className="mx-auto h-7 w-7 text-mute" />
            <p className="mt-3 text-[15px] font-semibold text-fg">
              {query.trim() ? `No signals match “${query.trim()}”` : "Nothing in this bucket right now"}
            </p>
            <p className="mx-auto mt-1 max-w-xs text-[13px] leading-relaxed text-[#5e5b71]">
              Try a different search, or show every flagged asset.
            </p>
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setFilter("ALL");
              }}
              className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#5b48f5] px-4 py-2.5 text-[13px] font-semibold text-white shadow-hero"
            >
              Show all flagged assets
            </button>
          </div>
        ) : (
          <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
            {filteredItems.map((item) => {
              const tone = REGIMES[item.regime.regime];
              const chip = metricLine(item.signals);
              const isOpen = selected?.assetId === item.asset.id;
              const active =
                isOpen &&
                (selected?.thesisId == null
                  ? !item.topThesis
                  : selected?.thesisId === item.topThesis?.id);
              return (
                <button
                  key={item.asset.id}
                  type="button"
                  onClick={() => openItem(item)}
                  aria-pressed={isOpen}
                  className={cx(
                    "flex w-full items-start gap-3 rounded-[24px] bg-white p-4 text-left shadow-soft transition hover:bg-[#fdfdff] active:scale-[0.99]",
                    (active || isOpen) && "ring-2 ring-[#5b48f5]/30",
                  )}
                >
                  <span
                    className={cx(
                      "flex h-11 w-11 shrink-0 items-center justify-center rounded-[16px] font-display text-[12px] font-bold tracking-tight",
                      tone.tile,
                    )}
                  >
                    {item.asset.symbol.slice(0, 4).toUpperCase()}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <span className="font-display text-[16px] font-bold tracking-tight text-fg">
                        {item.asset.symbol}
                      </span>
                      <span className="truncate text-[12px] text-mute">{item.asset.name}</span>
                      <RegimePill regime={item.regime.regime} short className="ml-auto" />
                    </span>
                    <span className="mt-1 block line-clamp-2 text-[13px] leading-snug text-[#5e5b71]">
                      {item.regime.headline}
                    </span>
                    {chip && (
                      <span className="mt-1.5 block truncate text-[12px] text-mute">{chip}</span>
                    )}
                    {item.topThesis && (
                      <span className="mt-2 flex flex-wrap items-center gap-1.5">
                        <SideBadge side={item.topThesis.side} />
                        <span className="text-[11.5px] font-medium text-mute">
                          {item.thesisCount} live {item.thesisCount === 1 ? "thesis" : "theses"}
                          {item.topThesis.hasDebate ? " · debate" : ""}
                        </span>
                      </span>
                    )}
                  </span>
                  <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-[#c9c6d8]" />
                </button>
              );
            })}
          </div>
        )
      ) : (
        /* Theses list */
        <div className="mt-3">
          {filteredTheses.length === 0 ? (
            <div className="rounded-[26px] bg-white px-6 py-12 text-center shadow-soft">
              <SearchX className="mx-auto h-7 w-7 text-mute" />
              <p className="mt-3 text-[15px] font-semibold text-fg">
                {query.trim()
                  ? `No theses match “${query.trim()}”`
                  : "No live theses returned by Centaur right now"}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {filteredTheses.map((t) => {
                const asset =
                  typeof t.assetId === "number" ? data.assetMap[String(t.assetId)] : undefined;
                const symbol = asset?.symbol ?? (t.assetId != null ? `#${t.assetId}` : "—");
                const regime =
                  typeof t.assetId === "number" ? regimeByAsset.get(t.assetId) : undefined;
                const isSel = selected?.thesisId === t.id && selected?.assetId === t.assetId;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => openThesisRow(t)}
                    aria-pressed={isSel}
                    className={cx(
                      "block w-full rounded-[24px] bg-white p-4 text-left shadow-soft transition hover:bg-[#fdfdff] active:scale-[0.99]",
                      isSel && "ring-2 ring-[#5b48f5]/30",
                    )}
                  >
                    <span className="flex items-center gap-2">
                      <SideBadge side={t.side} />
                      <span className="font-display text-[14px] font-bold tracking-tight text-fg">
                        {symbol}
                      </span>
                      {regime && (
                        <span className={cx("text-[11.5px] font-medium", REGIMES[regime.regime].text)}>
                          {REGIMES[regime.regime].short}
                        </span>
                      )}
                      <span className="ml-auto text-[11.5px] text-mute">#{t.id}</span>
                    </span>
                    <span className="mt-2 block line-clamp-2 text-[14px] font-medium leading-snug text-fg">
                      {t.title}
                    </span>
                    <span className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12px] text-mute">
                      <span>
                        <b className="font-semibold text-[#5e5b71]">{t.backerCount}</b> backers
                      </span>
                      <span>·</span>
                      <span>{t.horizon ?? t.kind}</span>
                      {t.debate && (
                        <>
                          <span>·</span>
                          <span className="font-medium text-[#4f3ef0]">debate</span>
                        </>
                      )}
                      {t.status !== "active" && (
                        <>
                          <span>·</span>
                          <span className="font-medium text-[#bd7704]">{t.status}</span>
                        </>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Gatekeeper sheet */}
      {selected && (
        <InspectorSheet
          key={`${selected.assetId}:${session}`}
          bundle={sheetBundle}
          loading={inspectLoading}
          error={inspectError}
          onClose={closeSheet}
          onSelectThesis={(thesisId) =>
            setSelected((prev) => (prev ? { assetId: prev.assetId, thesisId } : prev))
          }
          onRetry={() => setReloadTick((n) => n + 1)}
          onActionComplete={() => router.refresh()}
        />
      )}
    </main>
  );
}
