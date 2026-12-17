"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Bookmark,
  ChevronRight,
  Search,
  ShieldCheck,
  Sparkles,
  Target,
} from "lucide-react";
import { toggleSavedAsset, useAppState } from "@/lib/app-store";
import { fmtCompact } from "@/lib/format";
import { rulesLabel, rulesSummary, useRules } from "@/lib/rules-store";
import { MARKET_LABEL, assetMarket, openReturnFor } from "@/lib/thesis-view";
import { showToast } from "@/lib/toast-store";
import { openNewThesis } from "@/lib/ui-store";
import type { InspectBundle, MarketRegime } from "@/lib/types";
import type { ChartResponse, ChartTf } from "@/lib/market-types";
import { cx } from "@/components/ui";
import { InspectorSheet } from "@/components/InspectorSheet";
import { MonoTag, RegimeTag, SideChip, TickerAvatar } from "./primitives";
import { CandleChart, fmtPrice, fmtSignedPct, toneClass } from "./Charts";
import type { TerminalAsset } from "@/lib/feed";

type SheetTab = "overview" | "thesis" | "gate";
type UniverseFilter = "all" | "trap" | "stealth" | "momentum" | "neutral";

const TFS: ChartTf[] = ["1D", "1W", "1M", "1Y"];
const FILTER_TO_REGIME: Record<Exclude<UniverseFilter, "all">, MarketRegime> = {
  trap: "EXIT_LIQUIDITY_TRAP",
  stealth: "STEALTH_ALPHA",
  momentum: "CROWDED_MOMENTUM",
  neutral: "NEUTRAL_DISCOVERY",
};
const FILTERS: { key: UniverseFilter; label: string }[] = [
  { key: "all", label: "All" },
  { key: "trap", label: "Crowded" },
  { key: "stealth", label: "Stealth" },
  { key: "momentum", label: "Momentum" },
  { key: "neutral", label: "Neutral" },
];

function cap(s: string | null | undefined): string {
  if (!s) return "—";
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function priceRefs(signals: TerminalAsset["signals"]): { current: number | null; entry: number | null } {
  const cf = signals.crowdFade;
  const sm = signals.smartMoney;
  const eo = signals.earlyOpportunity;
  const si = signals.specialistIdea;
  const tr = signals.trending;
  const current =
    cf?.currentPrice ?? sm?.smart.currentPrice ?? sm?.crowd.currentPrice ?? eo?.currentPrice ?? si?.currentPrice ?? tr?.currentPrice ?? null;
  const entry =
    cf?.averageEntry ?? sm?.smart.averageEntry ?? sm?.crowd.averageEntry ?? eo?.averageEntry ?? si?.averageEntry ?? tr?.averageEntry ?? null;
  return { current: typeof current === "number" ? current : null, entry: typeof entry === "number" ? entry : null };
}

function UniversePanel({
  assets,
  selectedId,
  onSelect,
  filter,
  setFilter,
  query,
  setQuery,
  counts,
}: {
  assets: TerminalAsset[];
  selectedId: number;
  onSelect: (id: number) => void;
  filter: UniverseFilter;
  setFilter: (f: UniverseFilter) => void;
  query: string;
  setQuery: (q: string) => void;
  counts: Record<UniverseFilter, number>;
}) {
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return assets.filter((a) => {
      if (filter !== "all" && a.regime.regime !== FILTER_TO_REGIME[filter]) return false;
      if (!q) return true;
      return `${a.asset.symbol} ${a.asset.name} ${a.topThesis?.title ?? ""}`.toLowerCase().includes(q);
    });
  }, [assets, filter, query]);

  return (
    <section className="flex min-h-0 flex-col rounded-[22px] border border-line bg-panel p-3">
      <div className="flex items-center justify-between px-1">
        <h2 className="font-display text-[14px] font-semibold tracking-tight text-fg">Universe</h2>
        <span className="font-mono text-[9.5px] text-mute">{counts.all} setups</span>
      </div>
      <div className="mt-2.5 flex h-8 items-center gap-2 rounded-full border border-line bg-panel2 px-3">
        <Search className="h-3.5 w-3.5 shrink-0 text-mute" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Ticker or thesis"
          aria-label="Filter setups"
          className="min-w-0 flex-1 bg-transparent text-[11.5px] text-fg outline-none placeholder:text-mute"
        />
      </div>
      <div className="mt-2 flex flex-wrap gap-1">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            type="button"
            onClick={() => setFilter(f.key)}
            aria-pressed={filter === f.key}
            className={cx(
              "inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[10.5px] font-semibold leading-none transition",
              filter === f.key
                ? "border-[#5b48f5] bg-[#5b48f5] text-white"
                : "border-line bg-panel text-mute hover:border-line2 hover:text-fg",
            )}
          >
            {f.label}
            <span className="font-mono text-[8.5px] opacity-60">{counts[f.key]}</span>
          </button>
        ))}
      </div>
      <div className="scroll-thin mt-2 min-h-0 flex-1 space-y-0.5 overflow-y-auto pr-0.5 lg:max-h-[calc(100vh-240px)]">
        {filtered.length === 0 ? (
          <p className="px-2 py-6 text-center text-[11.5px] text-mute">No setups match.</p>
        ) : (
          filtered.map((a) => {
            const active = a.asset.id === selectedId;
            const open = openReturnFor(a.signals);
            return (
              <button
                key={a.asset.id}
                type="button"
                onClick={() => onSelect(a.asset.id)}
                aria-pressed={active}
                className={cx(
                  "flex w-full items-center gap-2.5 rounded-[13px] border px-2 py-2 text-left transition",
                  active ? "border-[#b9aff0] bg-[#f0edff]" : "border-transparent hover:bg-panel2",
                )}
              >
                <TickerAvatar symbol={a.asset.symbol} size="xs" />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5">
                    <span className="font-display text-[12px] font-semibold text-fg">{a.asset.symbol}</span>
                    <span className="truncate font-mono text-[8.5px] text-mute">{a.asset.name}</span>
                  </span>
                  <span className="mt-0.5 block truncate font-mono text-[8.5px] uppercase tracking-[0.05em] text-mute">
                    {a.thesisCount > 0 ? `${a.thesisCount} ${a.thesisCount === 1 ? "thesis" : "theses"}` : "No thesis"}
                    {a.topThesis ? ` · ${cap(a.topThesis.side)}` : ""}
                  </span>
                </span>
                <span className={cx("shrink-0 font-mono text-[10.5px] font-semibold", toneClass(open))}>
                  {fmtSignedPct(open, 1)}
                </span>
              </button>
            );
          })
        )}
      </div>
    </section>
  );
}

export function TerminalClient({
  assets,
  initialAssetId,
  initialThesisId,
  initialOpen,
  initialTab,
}: {
  assets: TerminalAsset[];
  initialAssetId: number | null;
  initialThesisId: number | null;
  initialOpen: boolean;
  initialTab: SheetTab;
}) {
  const router = useRouter();
  const app = useAppState();
  const rules = useRules();
  const initialAsset = assets.find((a) => a.asset.id === initialAssetId) ?? assets[0] ?? null;
  const autoOpen = initialOpen || initialThesisId != null;
  const [selectedId, setSelectedId] = useState<number>(initialAsset?.asset.id ?? 0);
  const selected = useMemo(
    () => assets.find((a) => a.asset.id === selectedId) ?? assets[0] ?? null,
    [assets, selectedId],
  );
  const [universeFilter, setUniverseFilter] = useState<UniverseFilter>("all");
  const [universeQuery, setUniverseQuery] = useState("");
  const [tf, setTf] = useState<ChartTf>("1D");
  const [chartByKey, setChartByKey] = useState<{ key: string; data: ChartResponse | null; error?: boolean } | null>(null);

  const [sheetOpen, setSheetOpen] = useState(autoOpen);
  const [sheetTab, setSheetTab] = useState<SheetTab>(initialTab);
  const [bundle, setBundle] = useState<InspectBundle | null>(null);
  const [bundleLoading, setBundleLoading] = useState(autoOpen);
  const [bundleError, setBundleError] = useState<string | null>(null);
  const requestSeq = useRef(0);

  async function fetchBundle(assetId: number, thesisId?: number | null, tab: SheetTab = "overview") {
    const seq = ++requestSeq.current;
    setSheetTab(tab);
    setSheetOpen(true);
    setBundle(null);
    setBundleError(null);
    setBundleLoading(true);
    try {
      const sp = new URLSearchParams({ assetId: String(assetId) });
      if (thesisId != null) sp.set("thesisId", String(thesisId));
      const res = await fetch(`/api/inspect?${sp.toString()}`, { cache: "no-store" });
      const json = await res.json().catch(() => null);
      if (seq !== requestSeq.current) return;
      if (!res.ok) {
        setBundleError(json?.error?.message ?? `Could not load this setup (HTTP ${res.status}).`);
        return;
      }
      setBundle(json as InspectBundle);
    } catch (err) {
      if (seq !== requestSeq.current) return;
      setBundleError(err instanceof Error ? err.message : "Network error while loading the setup.");
    } finally {
      if (seq === requestSeq.current) setBundleLoading(false);
    }
  }

  useEffect(() => {
    if (!autoOpen || !initialAsset) return;
    const ctrl = new AbortController();
    const seq = requestSeq.current;
    const sp = new URLSearchParams({ assetId: String(initialAsset.asset.id) });
    if (initialThesisId != null) sp.set("thesisId", String(initialThesisId));
    (async () => {
      try {
        const res = await fetch(`/api/inspect?${sp.toString()}`, { cache: "no-store", signal: ctrl.signal });
        const json = await res.json().catch(() => null);
        if (ctrl.signal.aborted || seq !== requestSeq.current) return;
        if (!res.ok) setBundleError(json?.error?.message ?? `Could not load this setup (HTTP ${res.status}).`);
        else setBundle(json as InspectBundle);
      } catch (err) {
        if (ctrl.signal.aborted || seq !== requestSeq.current) return;
        setBundleError(err instanceof Error ? err.message : "Network error while loading the setup.");
      } finally {
        if (!ctrl.signal.aborted && seq === requestSeq.current) setBundleLoading(false);
      }
    })();
    return () => ctrl.abort();
  }, [autoOpen, initialAsset, initialThesisId]);

  // Live candles for the selected asset / timeframe
  const chartKey = selected ? `${selected.asset.id}:${tf}` : "";
  useEffect(() => {
    if (!selected) return;
    const ctrl = new AbortController();
    const key = `${selected.asset.id}:${tf}`;
    const assetId = selected.asset.id;
    fetch(`/api/market/chart?assetId=${assetId}&tf=${tf}`, { signal: ctrl.signal, cache: "no-store" })
      .then(async (res) => {
        const json = await res.json().catch(() => null);
        if (!res.ok) {
          setChartByKey({ key, data: null, error: true });
          return;
        }
        setChartByKey({ key, data: json as ChartResponse });
      })
      .catch((err: unknown) => {
        if ((err as { name?: string })?.name === "AbortError") return;
        setChartByKey({ key, data: null, error: true });
      });
    return () => ctrl.abort();
  }, [selected, tf]);

  const counts = useMemo(() => {
    const c: Record<UniverseFilter, number> = { all: assets.length, trap: 0, stealth: 0, momentum: 0, neutral: 0 };
    for (const a of assets) {
      if (a.regime.regime === "EXIT_LIQUIDITY_TRAP") c.trap += 1;
      else if (a.regime.regime === "STEALTH_ALPHA") c.stealth += 1;
      else if (a.regime.regime === "CROWDED_MOMENTUM") c.momentum += 1;
      else c.neutral += 1;
    }
    return c;
  }, [assets]);

  const strip = useMemo(() => {
    const ranked = [...assets]
      .filter((a) => openReturnFor(a.signals) != null)
      .sort((a, b) => Math.abs(openReturnFor(b.signals) ?? 0) - Math.abs(openReturnFor(a.signals) ?? 0));
    return (ranked.length > 0 ? ranked : assets).slice(0, 22);
  }, [assets]);

  if (!selected) {
    return (
      <main className="mx-auto max-w-xl px-4 py-12 sm:px-6">
        <div className="rounded-[24px] border border-line bg-panel p-6">
          <h1 className="font-display text-[19px] font-semibold text-fg">No live setups loaded</h1>
          <p className="mt-2 text-[13px] text-mute">Centaur returned no signal rows. Retry shortly.</p>
        </div>
      </main>
    );
  }

  const chart = chartByKey?.key === chartKey ? chartByKey : null;
  const live = chart?.data ?? null;
  const prices = priceRefs(selected.signals);
  const openReturn = openReturnFor(selected.signals);
  const top = selected.topThesis;
  const watched = app.savedAssetIds.includes(selected.asset.id);
  const marketLabel = MARKET_LABEL[assetMarket(selected.asset)];
  const cf = selected.signals.crowdFade;
  const sm = selected.signals.smartMoney;
  const eo = selected.signals.earlyOpportunity;
  const si = selected.signals.specialistIdea;
  const tr = selected.signals.trending;

  const crowdValue = cf
    ? `${cap(cf.direction)} · ${cf.traderCount}`
    : sm
      ? `${cap(sm.crowd.direction)} · ${sm.crowd.eligibleCount}`
      : tr
        ? `${cap(tr.direction)} · ${tr.traderCount}`
        : "—";
  const leaderValue = sm
    ? `${cap(sm.smart.direction)} · ${sm.smart.eligibleCount}`
    : si
      ? `${cap(si.direction)} · ${si.specialists.length}`
      : "—";
  const livePrice = live?.price ?? prices.current;
  const liveChange = live?.changePct ?? null;

  const readRows: { label: string; active: boolean; text: string }[] = [
    {
      label: "Crowd Fade",
      active: Boolean(cf),
      text: cf
        ? `${cap(cf.direction)} · ${cf.traderCount} traders · net ${cf.net > 0 ? "+" : ""}${cf.net} · fade ${cf.fadeDirection}`
        : "Not flagged",
    },
    {
      label: "Leaders vs crowd",
      active: Boolean(sm),
      text: sm
        ? `Leaders ${sm.smart.direction} vs crowd ${sm.crowd.direction} · gap ${sm.gap.toFixed(2)} pts`
        : "Not flagged",
    },
    {
      label: "Early opportunity",
      active: Boolean(eo),
      text: eo
        ? `${cap(eo.direction)} · ${eo.traderCount} traders · ${
            typeof eo.movementPercent === "number" ? `${eo.movementPercent.toFixed(1)}% move` : "—"
          }`
        : "Not flagged",
    },
    {
      label: "Specialist ideas",
      active: Boolean(si),
      text: si ? `${si.specialists.length} specialists · ${cap(si.direction)}` : "Not flagged",
    },
    {
      label: "Trending · 7D",
      active: Boolean(tr),
      text: tr ? `${cap(tr.direction)} · ${tr.countBefore}→${tr.traderCount} traders · Δ ${tr.netNow - tr.netBefore > 0 ? "+" : ""}${tr.netNow - tr.netBefore}` : "Not flagged",
    },
  ];

  function onWatch() {
    if (!selected) return;
    const next = toggleSavedAsset(selected.asset.id);
    showToast(next ? `Watching ${selected.asset.symbol}` : `Removed ${selected.asset.symbol}`, {
      detail: next ? "Pinned to Portfolio → Watchlist." : undefined,
      tone: next ? "ok" : "default",
    });
  }

  return (
    <main className="mx-auto max-w-[1320px] px-4 pb-8 pt-3 sm:px-6 lg:px-8 lg:pt-5">
      {/* Heading */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <MonoTag>Terminal</MonoTag>
          <h1 className="mt-1 font-display text-[24px] font-semibold leading-none tracking-[-0.025em] text-fg sm:text-[28px]">
            Live tape
          </h1>
        </div>
        <div className="hidden items-center gap-2 lg:flex">
          <Link
            href="/theses"
            className="inline-flex items-center gap-1.5 rounded-full border border-line bg-panel px-3.5 py-2 text-[12px] font-medium text-fg transition hover:border-line2"
          >
            Theses
          </Link>
          <button
            type="button"
            onClick={() => openNewThesis()}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#5b48f5] px-4 py-2 text-[12px] font-semibold text-white transition hover:bg-[#4a38e0]"
          >
            <Sparkles className="h-3.5 w-3.5" /> State a belief
          </button>
        </div>
      </div>

      {/* Open-return ticker strip */}
      <div className="no-scrollbar -mx-4 mt-3 flex gap-1.5 overflow-x-auto border-y border-line/80 py-2 pr-4 pl-4 sm:-mx-6 sm:px-6 lg:mx-0 lg:rounded-full lg:border lg:bg-panel lg:px-2">
        {strip.map((a) => {
          const v = openReturnFor(a.signals);
          const active = a.asset.id === selected.asset.id;
          return (
            <button
              key={a.asset.id}
              type="button"
              onClick={() => setSelectedId(a.asset.id)}
              className={cx(
                "inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1.5 font-mono text-[10.5px] transition",
                active ? "bg-[#17142b] text-white" : "text-mute hover:bg-panel2 hover:text-fg",
              )}
            >
              <span className="font-semibold">{a.asset.symbol}</span>
              <span className={active ? "opacity-80" : v != null && v >= 0 ? "text-[#0a8f68]" : "text-[#d23c50]"}>
                {fmtSignedPct(v, 1)}
              </span>
            </button>
          );
        })}
      </div>

      <div className="mt-3 grid gap-3 lg:grid-cols-[270px_minmax(0,1fr)]">
        <aside className="hidden min-w-0 lg:sticky lg:top-4 lg:block lg:self-start">
          <UniversePanel
            assets={assets}
            selectedId={selected.asset.id}
            onSelect={setSelectedId}
            filter={universeFilter}
            setFilter={setUniverseFilter}
            query={universeQuery}
            setQuery={setUniverseQuery}
            counts={counts}
          />
        </aside>

        <div className="min-w-0 space-y-3">
          {/* Chart + quote */}
          <section className="rounded-[24px] border border-line bg-panel p-3.5 sm:p-4">
            <div className="flex items-start gap-3">
              <TickerAvatar symbol={selected.asset.symbol} size="md" />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <h2 className="font-display text-[19px] font-semibold leading-none tracking-tight text-fg">
                    {selected.asset.name}
                  </h2>
                  <span className="font-mono text-[11px] font-medium text-mute">{selected.asset.symbol}</span>
                </div>
                <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                  <RegimeTag regime={selected.regime.regime} short />
                  <span className="rounded-full border border-line bg-panel2 px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.08em] text-mute">
                    {marketLabel}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={onWatch}
                aria-pressed={watched}
                title={watched ? "Remove from Watchlist" : "Add to Watchlist"}
                className={cx(
                  "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3 text-[11.5px] font-semibold transition",
                  watched
                    ? "border-[#b9aff0] bg-[#f0edff] text-[#5b48f5]"
                    : "border-line bg-panel text-mute hover:border-line2 hover:text-fg",
                )}
              >
                <Bookmark className={cx("h-3.5 w-3.5", watched && "fill-[#5b48f5]")} />
                <span className="hidden sm:inline">{watched ? "Watching" : "Watch"}</span>
              </button>
            </div>

            <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
              <div>
                <div className="font-display text-[34px] font-semibold leading-none tracking-[-0.03em] text-fg">
                  {fmtPrice(livePrice)}
                </div>
                <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[11.5px]">
                  <span className={cx("font-semibold", toneClass(liveChange))}>{fmtSignedPct(liveChange)}</span>
                  <span className="text-mute">24h</span>
                  {live?.high != null && live?.low != null && (
                    <span className="hidden text-mute sm:inline">
                      · H {fmtPrice(live.high)} · L {fmtPrice(live.low)}
                    </span>
                  )}
                  <span className="text-mute/70">· {live?.source ?? "live prices"}</span>
                </div>
              </div>
              <div className="flex items-center gap-1 rounded-full bg-panel2 p-1">
                {TFS.map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setTf(r)}
                    className={cx(
                      "rounded-full px-2.5 py-1.5 font-mono text-[10px] font-semibold transition",
                      tf === r ? "bg-white text-fg shadow-sm" : "text-mute hover:text-fg",
                    )}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-3">
              {chart?.error ? (
                <div className="flex h-[280px] flex-col items-center justify-center gap-1 rounded-[16px] bg-panel2 px-4 text-center">
                  <span className="text-[13px] font-medium text-fg">No live chart for {selected.asset.symbol}</span>
                  <span className="text-[11.5px] text-mute">
                    {live?.source ?? "Price provider"} does not list this ticker, or the feed is down.
                  </span>
                </div>
              ) : live ? (
                <CandleChart
                  candles={live.candles}
                  tf={tf}
                  refEntry={prices.entry}
                  refLabel="Centaur avg entry"
                  height={286}
                />
              ) : (
                <div className="h-[286px] animate-pulse rounded-[16px] bg-panel2" />
              )}
            </div>

            {/* Key metrics */}
            <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-3 border-t border-line pt-3 sm:grid-cols-4">
              {[
                { label: "Crowd", value: crowdValue, tone: "" },
                { label: "Leaders", value: leaderValue, tone: "" },
                { label: "Open return", value: fmtSignedPct(openReturn, 1), tone: toneClass(openReturn) },
                {
                  label: "Avg entry",
                  value: prices.entry != null ? fmtPrice(prices.entry) : "—",
                  tone: "",
                },
              ].map((m) => (
                <div key={m.label}>
                  <div className="font-mono text-[8.5px] uppercase tracking-[0.1em] text-mute">{m.label}</div>
                  <div className={cx("mt-0.5 font-display text-[15px] font-semibold leading-none tracking-tight", m.tone || "text-fg")}>
                    {m.value}
                  </div>
                </div>
              ))}
            </div>

            {/* Actions */}
            <div className="mt-3.5 flex flex-wrap items-center gap-2">
              {top ? (
                <>
                  <button
                    type="button"
                    onClick={() => void fetchBundle(selected.asset.id, top.id, "gate")}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-[#5b48f5] px-4 py-2.5 text-[12.5px] font-semibold text-white transition hover:bg-[#4a38e0] sm:flex-none"
                  >
                    <ShieldCheck className="h-3.5 w-3.5" /> Open gate
                  </button>
                  <button
                    type="button"
                    onClick={() => void fetchBundle(selected.asset.id, top.id, "thesis")}
                    className="inline-flex flex-1 items-center justify-center rounded-full border border-line bg-panel px-4 py-2.5 text-[12.5px] font-medium text-fg transition hover:border-line2 sm:flex-none"
                  >
                    Read thesis
                  </button>
                  <span className="ml-auto hidden font-mono text-[9.5px] text-mute sm:inline">
                    {selected.thesisCount} live thesis{selected.thesisCount === 1 ? "" : "es"} ·{" "}
                    {selected.regime.trapSide ? `crowded side ${selected.regime.trapSide.toUpperCase()}` : selected.regime.label}
                  </span>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => openNewThesis()}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#5b48f5] px-4 py-2.5 text-[12.5px] font-semibold text-white transition hover:bg-[#4a38e0]"
                >
                  <Sparkles className="h-3.5 w-3.5" /> State a belief on {selected.asset.symbol}
                </button>
              )}
            </div>
          </section>

          {/* Read + thesis */}
          <div className="grid gap-3 xl:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
            <section className="rounded-[22px] border border-line bg-panel p-4">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-[14.5px] font-semibold tracking-tight text-fg">Centaur read</h3>
                <span className="font-mono text-[8.5px] uppercase tracking-[0.1em] text-mute">live positioning</span>
              </div>
              <div className="mt-2 divide-y divide-line">
                {readRows.map((row) => (
                  <div key={row.label} className="flex items-center gap-2 py-2">
                    <span
                      className={cx(
                        "h-1.5 w-1.5 shrink-0 rounded-full",
                        row.active ? "bg-[#5b48f5]" : "bg-line2",
                      )}
                    />
                    <span className={cx("w-[112px] shrink-0 text-[11.5px] font-medium", row.active ? "text-fg" : "text-mute")}>
                      {row.label}
                    </span>
                    <span
                      className={cx(
                        "min-w-0 flex-1 truncate text-right font-mono text-[10px]",
                        row.active ? "text-dim" : "text-mute/70",
                      )}
                      title={row.text}
                    >
                      {row.text}
                    </span>
                  </div>
                ))}
              </div>
            </section>

            <section className="flex flex-col rounded-[22px] border border-line bg-panel p-4">
              {top ? (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <SideChip side={top.side} />
                      {top.hasDebate && (
                        <span className="rounded-full border border-[#c9d8f6] bg-[#eef4ff] px-2 py-0.5 font-mono text-[8.5px] uppercase tracking-[0.08em] text-[#2f5fb3]">
                          debate
                        </span>
                      )}
                    </div>
                    <span className="font-mono text-[9.5px] text-mute">
                      #{top.id} · {fmtCompact(top.backerCount)} backers
                    </span>
                  </div>
                  <h3 className="mt-2.5 font-display text-[18px] font-semibold leading-[1.24] tracking-[-0.015em] text-fg sm:text-[20px]">
                    {top.title}
                  </h3>
                  {top.wrongIf && (
                    <div className="mt-3 flex items-start gap-2 rounded-[12px] border border-[#f2ccd1] bg-[#fff5f5] px-3 py-2.5">
                      <Target className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#d23c50]" />
                      <p className="min-w-0 text-[12px] leading-snug text-[#6b2331]">
                        <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-[#d23c50]">
                          Invalidated if{" "}
                        </span>
                        <span className="line-clamp-2">{top.wrongIf}</span>
                      </p>
                    </div>
                  )}
                  <div className="mt-auto flex items-center justify-between gap-2 pt-3">
                    <span className="font-mono text-[9.5px] text-mute">
                      {top.mustBeTrue ? "Must-be-true on file" : "No must-be-true"} · {top.status}
                    </span>
                    <button
                      type="button"
                      onClick={() => void fetchBundle(selected.asset.id, top.id, "thesis")}
                      className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#5b48f5] hover:underline"
                    >
                      Full thesis <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <h3 className="font-display text-[16px] font-semibold text-fg">No live thesis on {selected.asset.symbol}</h3>
                  <p className="mt-1.5 text-[12.5px] text-mute">
                    Signals still show which side is crowded. Nothing to track until a structured thesis appears.
                  </p>
                  <div className="mt-auto pt-3">
                    <button
                      type="button"
                      onClick={() => openNewThesis()}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#5b48f5] px-3.5 py-2 text-[12px] font-semibold text-white transition hover:bg-[#4a38e0]"
                    >
                      <Sparkles className="h-3.5 w-3.5" /> State a belief
                    </button>
                  </div>
                </>
              )}
            </section>
          </div>

          {/* Rules line */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-full border border-line bg-panel px-4 py-2.5">
            <span className="flex items-center gap-2 text-[11.5px] text-mute">
              <ShieldCheck className="h-3.5 w-3.5 text-[#5b48f5]" />
              Gate: <b className="font-semibold text-fg">{rulesLabel(rules.presetId)}</b> · {rulesSummary(rules.policy)}
            </span>
            <Link href="/portfolio?tab=rules" className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[#5b48f5] hover:underline">
              Tune <ChevronRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {/* Mobile universe */}
          <div className="lg:hidden">
            <UniversePanel
              assets={assets}
              selectedId={selected.asset.id}
              onSelect={(id) => {
                setSelectedId(id);
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              filter={universeFilter}
              setFilter={setUniverseFilter}
              query={universeQuery}
              setQuery={setUniverseQuery}
              counts={counts}
            />
          </div>
        </div>
      </div>

      {sheetOpen && (
        <InspectorSheet
          initialTab={sheetTab}
          bundle={bundle}
          loading={bundleLoading}
          error={bundleError}
          onClose={() => {
            requestSeq.current += 1;
            setSheetOpen(false);
            setBundleLoading(false);
          }}
          onSelectThesis={(thesisId) => void fetchBundle(selected.asset.id, thesisId, sheetTab)}
          onRetry={() => void fetchBundle(selected.asset.id, bundle?.selectedThesis?.summary.id ?? top?.id ?? null, sheetTab)}
          onActionComplete={() => router.refresh()}
        />
      )}
    </main>
  );
}
