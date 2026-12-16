"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ChevronRight,
  ListFilter,
  RefreshCw,
  RotateCcw,
  Search,
} from "lucide-react";
import type { InspectBundle, MarketRegime, RadarData, RadarItem, ThesisSummary } from "@/lib/types";
import { REGIME_META } from "@/lib/crux-engine";
import { fmtUtcTime } from "@/lib/format";
import { GatekeeperInspector } from "./GatekeeperInspector";
import {
  MonoLabel,
  REGIME_TONE,
  RegimeBadge,
  SidePill,
  cx,
  signalChips,
} from "./ui";

interface Selection {
  assetId: number;
  thesisId: number | null;
}

interface RadarWorkspaceProps {
  initialData: RadarData;
  initialAssetId?: number | null;
  initialThesisId?: number | null;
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
  EXIT_LIQUIDITY_TRAP: "Traps",
  STEALTH_ALPHA: "Stealth Alpha",
  CROWDED_MOMENTUM: "Momentum",
  NEUTRAL_DISCOVERY: "Neutral",
};

function chooseInitial(
  data: RadarData,
  assetId?: number | null,
  thesisId?: number | null,
): Selection | null {
  if (assetId && Number.isInteger(assetId) && assetId > 0) {
    return { assetId, thesisId: thesisId && thesisId > 0 ? thesisId : null };
  }
  const withThesis = data.items.find((item) => item.topThesis);
  if (withThesis?.topThesis) {
    return { assetId: withThesis.asset.id, thesisId: withThesis.topThesis.id };
  }
  if (data.items[0]) return { assetId: data.items[0].asset.id, thesisId: null };
  return null;
}

export function RadarWorkspace({
  initialData,
  initialAssetId,
  initialThesisId,
}: RadarWorkspaceProps) {
  const router = useRouter();
  const [data, setData] = useState<RadarData>(initialData);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("signals");
  const [filter, setFilter] = useState<RegimeFilter>("ALL");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<Selection | null>(() =>
    chooseInitial(initialData, initialAssetId, initialThesisId),
  );
  // Inspector fetch result is keyed by the selection + retry tick, so loading/error states
  // derive from it instead of being set synchronously inside the effect.
  const [inspectResult, setInspectResult] = useState<{
    key: string;
    bundle?: InspectBundle;
    error?: string;
  } | null>(null);
  const [reloadTick, setReloadTick] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const inspectorRef = useRef<HTMLElement | null>(null);
  const radarRef = useRef<HTMLElement | null>(null);

  // On phones/tablets the inspector renders below the radar list. When a card is tapped,
  // bring the Gatekeeper into view so the tap visibly does something.
  const revealInspector = useCallback(() => {
    if (typeof window === "undefined") return;
    if (window.matchMedia("(max-width: 1279px)").matches) {
      window.setTimeout(() => {
        inspectorRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 80);
    }
  }, []);

  const requestKey = selected
    ? `${selected.assetId}:${selected.thesisId ?? "auto"}:${reloadTick}`
    : null;
  const resultMatches = inspectResult !== null && requestKey !== null && inspectResult.key === requestKey;
  const inspect = resultMatches ? (inspectResult.bundle ?? null) : null;
  const inspectError = resultMatches ? (inspectResult.error ?? null) : null;
  const inspectLoading = requestKey !== null && !resultMatches;

  /* -------- fetch inspector bundle whenever selection changes -------- */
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
      .then((bundle) => {
        setInspectResult({ key: requestKey, bundle });
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setInspectResult({
          key: requestKey,
          error: err instanceof Error ? err.message : "Failed to load setup",
        });
      });
    return () => controller.abort();
  }, [selected, requestKey]);

  /* -------- keep the URL shareable (?asset=&thesis=) -------- */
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

  const selectAsset = useCallback(
    (item: RadarItem) => {
      setSelected({ assetId: item.asset.id, thesisId: item.topThesis?.id ?? null });
      revealInspector();
    },
    [revealInspector],
  );

  const selectThesisRow = useCallback(
    (thesis: ThesisSummary) => {
      if (typeof thesis.assetId !== "number") return;
      setSelected({ assetId: thesis.assetId, thesisId: thesis.id });
      revealInspector();
    },
    [revealInspector],
  );

  async function refreshRadar() {
    setRefreshing(true);
    setError(null);
    try {
      const res = await fetch("/api/radar", { cache: "no-store" });
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error?.message ?? `Refresh failed (HTTP ${res.status})`);
      const next = json as RadarData;
      setData(next);
      if (selected && !next.items.some((i) => i.asset.id === selected.assetId)) {
        setSelected(chooseInitial(next));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Refresh failed");
    } finally {
      setRefreshing(false);
    }
  }

  return (
    <main className="mx-auto max-w-[1640px] px-4 py-5 lg:px-6">
      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,600px)] 2xl:grid-cols-[minmax(0,1fr)_minmax(0,660px)]">
        {/* ------------------------------ Left: radar ------------------------------ */}
        <section
          ref={radarRef}
          id="radar"
          className="min-w-0 scroll-mt-[84px]"
        >
          <div className="flex flex-wrap items-center gap-3 px-1 pb-1 pt-1 sm:px-2">
            <div className="flex items-center gap-2">
              <h1 className="font-display text-[22px] font-semibold tracking-tight text-fg">
                Divergence Radar
              </h1>
            </div>
            <div className="ml-auto flex items-center gap-2.5">
              <span className="hidden font-mono text-[10px] text-mute sm:inline">
                snapshot {fmtUtcTime(data.generatedAt)}
              </span>
              <button
                type="button"
                onClick={refreshRadar}
                disabled={refreshing}
                className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white/[0.03] px-3 py-2 font-mono text-[10px] uppercase tracking-[0.1em] text-dim transition hover:border-line2 hover:text-fg active:scale-[0.97] disabled:opacity-60"
              >
                <RefreshCw className={cx("h-3 w-3", refreshing && "animate-spin")} />
                Refresh
              </button>
            </div>
          </div>

          {data.degraded.length > 0 && (
            <div className="mx-3 mt-3 flex items-start gap-2 rounded-lg border border-warn/30 bg-warn/[0.06] px-2.5 py-2 text-[11px] text-warn sm:mx-4">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>
                Partial data — {data.degraded.map((d) => `${d.source}: ${d.message}`).join(" · ")}
              </span>
            </div>
          )}
          {error && (
            <div className="mx-3 mt-3 flex items-start gap-2 rounded-lg border border-trap/35 bg-trap/[0.07] px-2.5 py-2 text-[11px] text-[#ffb3bd] sm:mx-4">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2 px-3 pt-3 sm:px-4">
            <div className="inline-flex rounded-full border border-line bg-ink/60 p-1 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
              <button
                type="button"
                onClick={() => setTab("signals")}
                className={cx(
                  "inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12.5px] font-medium transition active:scale-[0.97]",
                  tab === "signals"
                    ? "bg-fg text-[#090c11] shadow-sm"
                    : "text-dim hover:text-fg",
                )}
              >
                Signals
                <span className="font-mono text-[10px] opacity-70">{data.items.length}</span>
              </button>
              <button
                type="button"
                onClick={() => setTab("theses")}
                className={cx(
                  "inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12.5px] font-medium transition active:scale-[0.97]",
                  tab === "theses"
                    ? "bg-fg text-[#090c11] shadow-sm"
                    : "text-dim hover:text-fg",
                )}
              >
                Live theses
                <span className="font-mono text-[10px] opacity-70">{data.theses.length}</span>
              </button>
            </div>
            <span className="ml-auto hidden items-center gap-1.5 font-mono text-[10px] text-mute sm:inline-flex">
              <ListFilter className="h-3 w-3" />
              {tab === "signals"
                ? `${counts.EXIT_LIQUIDITY_TRAP} trap · ${counts.STEALTH_ALPHA} stealth · ${counts.CROWDED_MOMENTUM} momentum · ${counts.NEUTRAL_DISCOVERY} neutral`
                : "Ranked by Centaur importance"}
            </span>
          </div>

          {/* Search — like the trading-app refs */}
          <div className="px-3 pt-1 sm:px-4">
            <label className="flex items-center gap-2 rounded-full border border-line bg-panel px-3.5 py-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] transition focus-within:border-line2">
              <Search className="h-4 w-4 shrink-0 text-mute" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={
                  tab === "signals" ? "Search symbol or name…" : "Search thesis or symbol…"
                }
                aria-label="Search radar"
                className="w-full bg-transparent text-[13.5px] text-fg outline-none placeholder:text-mute"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  className="shrink-0 rounded-full bg-white/[0.07] px-2 py-0.5 text-[10px] font-medium text-dim transition hover:text-fg"
                >
                  Clear
                </button>
              )}
            </label>
          </div>

          {tab === "signals" && (
            <div className="scroll-thin mt-2.5 flex gap-1.5 overflow-x-auto px-3 pb-1 sm:px-4">
              <FilterChip
                active={filter === "ALL"}
                onClick={() => setFilter("ALL")}
                label="All flagged"
                count={data.items.length}
              />
              {FILTER_ORDER.map((r) => (
                <FilterChip
                  key={r}
                  active={filter === r}
                  onClick={() => setFilter(r)}
                  label={FILTER_LABEL[r]}
                  count={counts[r]}
                  dotClass={REGIME_TONE[r].dot}
                />
              ))}
            </div>
          )}

          {tab === "signals" ? (
            <div className="scroll-thin mt-1.5 max-h-[58vh] space-y-2 overflow-y-auto p-3 sm:p-4 xl:max-h-[calc(100vh-238px)]">
              {filteredItems.length === 0 && (
                <div className="rounded-xl border border-dashed border-line2 bg-panel2/40 p-6 text-center">
                  <p className="text-[13px] text-dim">No assets in this bucket right now.</p>
                  <button
                    type="button"
                    onClick={() => setFilter("ALL")}
                    className="mt-2 text-[12px] font-medium text-brand hover:underline"
                  >
                    Show all flagged assets
                  </button>
                </div>
              )}
              {filteredItems.map((item) => {
                const active = selected?.assetId === item.asset.id && selected.thesisId != null
                  ? true
                  : selected?.assetId === item.asset.id && !item.topThesis;
                const tone = REGIME_TONE[item.regime.regime];
                const chips = signalChips(item.signals).slice(0, 1);
                return (
                  <button
                    key={item.asset.id}
                    type="button"
                    onClick={() => selectAsset(item)}
                    aria-pressed={active}
                    className={cx(
                      "group relative flex w-full items-start gap-3 rounded-[24px] p-4 text-left shadow-[0_10px_30px_-18px_rgba(0,0,0,0.8)] transition active:scale-[0.99]",
                      active
                        ? "bg-brand/[0.08] ring-1 ring-brand/40"
                        : "bg-panel hover:bg-panel2",
                    )}
                  >
                    <span className={cx("mt-0.5 h-10 w-1 shrink-0 rounded-full", tone.bar)} />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="font-mono text-[13px] font-semibold tracking-wide text-fg">
                          {item.asset.symbol}
                        </span>
                        <span className="max-w-[150px] truncate text-[12px] text-mute sm:max-w-[220px]">
                          {item.asset.name}
                        </span>
                        <RegimeBadge regime={item.regime.regime} short className="ml-auto" />
                      </div>
                      <p className="mt-1.5 line-clamp-2 text-[13px] leading-snug text-dim">
                        {item.regime.headline}
                      </p>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {chips.map((chip, i) => (
                          <span
                            key={i}
                            className="rounded-md border border-line bg-ink/50 px-1.5 py-0.5 font-mono text-[10px] text-dim"
                          >
                            {chip}
                          </span>
                        ))}
                        {item.topThesis && (
                          <span className="rounded-md border border-brand/25 bg-brand/[0.07] px-1.5 py-0.5 font-mono text-[10px] text-brand">
                            {item.thesisCount} thesis{item.thesisCount === 1 ? "" : "es"} · top{" "}
                            {item.topThesis.side.toUpperCase()}
                          </span>
                        )}
                        {item.topThesis?.hasDebate && (
                          <span className="rounded-md border border-info/25 bg-info/[0.07] px-1.5 py-0.5 font-mono text-[10px] text-info">
                            debate
                          </span>
                        )}
                      </div>
                    </div>
                    <ChevronRight
                      className={cx(
                        "mt-1 h-4 w-4 shrink-0 transition",
                        active ? "text-brand" : "text-mute/50 group-hover:text-dim",
                      )}
                    />
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="scroll-thin mt-2 max-h-[58vh] space-y-2 overflow-y-auto p-3 sm:p-4 xl:max-h-[calc(100vh-190px)]">
              {filteredTheses.length === 0 && (
                <div className="rounded-[22px] bg-panel p-6 text-center text-[13px] text-dim">
                  {query.trim()
                    ? `No theses match “${query.trim()}”.`
                    : "No live theses returned by Centaur right now."}
                </div>
              )}
              {filteredTheses.map((t) => {
                const asset = typeof t.assetId === "number" ? data.assetMap[String(t.assetId)] : undefined;
                const symbol = asset?.symbol ?? (t.assetId != null ? `#${t.assetId}` : "—");
                const regime = typeof t.assetId === "number" ? regimeByAsset.get(t.assetId) : undefined;
                const isSel = selected?.thesisId === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => selectThesisRow(t)}
                    aria-pressed={isSel}
                    className={cx(
                      "block w-full rounded-[24px] p-4 text-left shadow-[0_10px_30px_-18px_rgba(0,0,0,0.8)] transition active:scale-[0.99]",
                      isSel ? "bg-brand/[0.08] ring-1 ring-brand/40" : "bg-panel hover:bg-panel2",
                    )}
                  >
                    <div className="flex items-center gap-2">
                      <SidePill side={t.side} />
                      <span className="font-mono text-[12px] font-semibold tracking-wide text-fg">
                        {symbol}
                      </span>
                      {regime && (
                        <span
                          className={cx(
                            "font-mono text-[9.5px] uppercase tracking-[0.1em]",
                            REGIME_TONE[regime.regime].text,
                          )}
                        >
                          {REGIME_META[regime.regime].short}
                        </span>
                      )}
                      <span className="ml-auto font-mono text-[10px] text-mute">#{t.id}</span>
                    </div>
                    <p className="mt-1.5 line-clamp-2 text-[13px] leading-snug text-fg/90">
                      {t.title}
                    </p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[10px] text-mute">
                      <span>
                        <b className="text-dim">{t.backerCount}</b> backers
                      </span>
                      <span>·</span>
                      <span>
                        imp <b className="text-dim">{t.importance.toFixed(0)}</b>
                      </span>
                      <span>·</span>
                      <span>{t.horizon ?? t.kind}</span>
                      {t.debate && (
                        <>
                          <span>·</span>
                          <span className="text-info">debate</span>
                        </>
                      )}
                      {t.status !== "active" && (
                        <>
                          <span>·</span>
                          <span className="text-warn">{t.status}</span>
                        </>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          <p className="px-4 pb-2 pt-1 font-mono text-[9.5px] leading-relaxed text-mute/80 sm:px-5">
            Regime tags are CRUX’s classification of Centaur’s live signal views.
          </p>
        </section>

        {/* --------------------------- Right: inspector --------------------------- */}
        <aside
          ref={inspectorRef}
          id="gatekeeper"
          className="scroll-thin min-w-0 scroll-mt-[84px] rounded-[28px] bg-panel shadow-[0_20px_60px_-24px_rgba(0,0,0,0.8)] xl:sticky xl:top-[16px] xl:max-h-[calc(100vh-32px)] xl:overflow-y-auto"
        >
          <div aria-hidden className="mx-auto mt-2.5 h-[5px] w-12 rounded-full bg-white/20 xl:hidden" />
          <div className="flex items-center justify-between gap-2 border-b border-line/70 px-4 py-2.5 xl:hidden">
            <button
              type="button"
              onClick={() => radarRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })}
              className="inline-flex items-center gap-1.5 rounded-lg border border-line2 bg-white/[0.04] px-2.5 py-1.5 text-[12px] font-medium text-fg transition hover:bg-white/[0.08]"
            >
              ← Back to radar
            </button>
            <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-mute">
              Gatekeeper Inspector
            </span>
          </div>
          {!inspect && inspectLoading && <InspectorSkeleton />}

          {!inspect && !inspectLoading && inspectError && (
            <div className="rounded-2xl border border-trap/35 bg-trap/[0.06] p-5">
              <div className="flex items-center gap-2 text-[13px] font-semibold text-[#ff93a2]">
                <AlertTriangle className="h-4 w-4" /> Could not load this setup
              </div>
              <p className="mt-1.5 break-words text-[12px] leading-relaxed text-dim">
                {inspectError}
              </p>
              <button
                type="button"
                onClick={() => setReloadTick((n) => n + 1)}
                className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-line2 bg-white/[0.04] px-3 py-1.5 text-[12px] font-medium text-fg transition hover:bg-white/[0.08]"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Retry
              </button>
            </div>
          )}

          {!inspect && !inspectLoading && !inspectError && (
            <div className="rounded-2xl border border-dashed border-line2 bg-panel2/30 p-10 text-center">
              <MonoLabel>Gatekeeper inspector</MonoLabel>
              <p className="mt-2 text-[13px] text-dim">
                Select a flagged asset or a live thesis to inspect its debate, backers and gate
                verdict.
              </p>
            </div>
          )}

          {inspect && (
            <div className="relative">
              {inspectLoading && (
                <div className="absolute inset-x-0 top-0 z-10 h-0.5 overflow-hidden bg-white/[0.04]">
                  <div className="animate-sweep h-full w-1/3 bg-brand" />
                </div>
              )}
              <div className={cx("transition-opacity duration-200", inspectLoading && "opacity-60")}>
                <GatekeeperInspector
                  key={`${inspect.asset.id}:${inspect.selectedThesis?.summary.id ?? "none"}`}
                  bundle={inspect}
                  onSelectThesis={(thesisId) => {
                    setSelected({ assetId: inspect.asset.id, thesisId });
                    revealInspector();
                  }}
                  onActionComplete={() => router.refresh()}
                />
              </div>
            </div>
          )}

          {inspect && inspectError && (
            <div className="mx-4 mb-4 flex items-start gap-2 rounded-lg border border-trap/35 bg-trap/[0.07] px-2.5 py-2 text-[11px] text-[#ffb3bd] sm:mx-5">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span className="flex-1">{inspectError}</span>
              <button
                type="button"
                onClick={() => setReloadTick((n) => n + 1)}
                className="font-semibold underline underline-offset-2"
              >
                Retry
              </button>
            </div>
          )}
        </aside>
      </div>
    </main>
  );
}

function FilterChip({
  active,
  onClick,
  label,
  count,
  dotClass,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  count: number;
  dotClass?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cx(
        "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11.5px] font-medium transition",
        active
          ? "border-brand/50 bg-brand/[0.09] text-fg"
          : "border-line bg-panel2/40 text-dim hover:border-line2 hover:text-fg",
      )}
    >
      {dotClass && <span className={cx("h-1.5 w-1.5 rounded-full", dotClass)} />}
      {label}
      <span className="font-mono text-[10px] text-mute">{count}</span>
    </button>
  );
}

function InspectorSkeleton() {
  return (
    <div className="animate-pulse p-5">
      <div className="flex items-center gap-3">
        <div className="h-11 w-11 rounded-xl bg-white/[0.05]" />
        <div className="space-y-2">
          <div className="h-4 w-36 rounded bg-white/[0.06]" />
          <div className="h-3 w-48 rounded bg-white/[0.04]" />
        </div>
      </div>
      <div className="mt-6 space-y-2">
        <div className="h-3 w-28 rounded bg-white/[0.05]" />
        <div className="h-3 w-full rounded bg-white/[0.04]" />
        <div className="h-24 w-full rounded-xl bg-white/[0.04]" />
        <div className="h-16 w-full rounded-xl bg-white/[0.04]" />
      </div>
      <div className="mt-6 space-y-2">
        <div className="h-3 w-32 rounded bg-white/[0.05]" />
        <div className="h-5 w-3/4 rounded bg-white/[0.05]" />
        <div className="h-3 w-full rounded bg-white/[0.04]" />
        <div className="h-14 w-full rounded-xl bg-white/[0.04]" />
        <div className="h-14 w-full rounded-xl bg-white/[0.04]" />
      </div>
      <p className="mt-6 text-center font-mono text-[10px] uppercase tracking-[0.18em] text-mute">
        Hydrating live Centaur data…
      </p>
    </div>
  );
}
