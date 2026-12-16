"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  ArrowUpRight,
  Bookmark,
  Check,
  ChevronRight,
  Search,
  ShieldCheck,
  Sparkles,
  Target,
} from "lucide-react";
import { toggleSavedAsset, useAppState } from "@/lib/app-store";
import { fmtCompact, fmtMoney, fmtPct, isNum, signed } from "@/lib/format";
import { rulesLabel, rulesSummary, useRules } from "@/lib/rules-store";
import { assetMarket, MARKET_LABEL, openReturnFor, primarySignalLine } from "@/lib/thesis-view";
import { showToast } from "@/lib/toast-store";
import { openNewThesis } from "@/lib/ui-store";
import type { InspectBundle, MarketRegime } from "@/lib/types";
import { cx } from "@/components/ui";
import { InspectorSheet } from "@/components/InspectorSheet";
import {
  MonoTag,
  RegimeTag,
  SideChip,
  TickerAvatar,
  toneForSymbol,
} from "./primitives";
import type { TerminalAsset } from "@/lib/feed";

type SheetTab = "overview" | "thesis" | "gate";
type UniverseFilter = "all" | "trap" | "stealth" | "momentum" | "neutral";

const FILTER_TO_REGIME: Record<Exclude<UniverseFilter, "all">, MarketRegime> = {
  trap: "EXIT_LIQUIDITY_TRAP",
  stealth: "STEALTH_ALPHA",
  momentum: "CROWDED_MOMENTUM",
  neutral: "NEUTRAL_DISCOVERY",
};

const FILTERS: { key: UniverseFilter; label: string }[] = [
  { key: "all", label: "All" },
  { key: "trap", label: "Traps" },
  { key: "stealth", label: "Stealth" },
  { key: "momentum", label: "Momentum" },
  { key: "neutral", label: "Neutral" },
];

function cap(s: string | null | undefined): string {
  if (!s) return "—";
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function clamp01(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(1, n));
}

function priceRefs(signals: TerminalAsset["signals"]): { current: number | null; entry: number | null; status?: string } {
  const cf = signals.crowdFade;
  const sm = signals.smartMoney;
  const eo = signals.earlyOpportunity;
  const si = signals.specialistIdea;
  const tr = signals.trending;
  const current =
    cf?.currentPrice ??
    sm?.smart.currentPrice ??
    sm?.crowd.currentPrice ??
    eo?.currentPrice ??
    si?.currentPrice ??
    tr?.currentPrice ??
    null;
  const entry =
    cf?.averageEntry ??
    sm?.smart.averageEntry ??
    sm?.crowd.averageEntry ??
    eo?.averageEntry ??
    si?.averageEntry ??
    tr?.averageEntry ??
    null;
  return { current: typeof current === "number" ? current : null, entry: typeof entry === "number" ? entry : null };
}

function buildDrivers(ta: TerminalAsset) {
  const { crowdFade: cf, smartMoney: sm, earlyOpportunity: eo, specialistIdea: si, trending: tr } = ta.signals;
  const openRet = openReturnFor(ta.signals);
  const rows: { key: string; label: string; active: boolean; text: string; strength: number }[] = [];

  rows.push({
    key: "crowd",
    label: "Crowd Fade",
    active: Boolean(cf),
    text: cf
      ? `${cap(cf.direction)} · ${cf.traderCount} traders · net ${signed(cf.net, 0)} · fade leans ${cf.fadeDirection}`
      : "Not flagged in Centaur's live Crowd Fade view.",
    strength: cf ? clamp01(Math.abs(cf.net) / Math.max(4, cf.traderCount)) : 0,
  });
  rows.push({
    key: "smart",
    label: "Leaders vs crowd",
    active: Boolean(sm),
    text: sm
      ? `Leaders ${sm.smart.direction} vs crowd ${sm.crowd.direction} · gap ${sm.gap.toFixed(2)} pts · ${sm.smart.eligibleCount} eligible leaders`
      : "No leader-vs-crowd divergence live for this asset.",
    strength: sm ? clamp01(sm.gap / 8) : 0,
  });
  rows.push({
    key: "early",
    label: "Early opportunity",
    active: Boolean(eo),
    text: eo
      ? `${cap(eo.direction)} · ${eo.traderCount} traders · ${
          isNum(eo.movementPercent) ? `${fmtPct(eo.movementPercent, 1)} move` : "move not priced"
        } · open return ${isNum(eo.openReturnPercent) ? fmtPct(eo.openReturnPercent, 1) : "—"}`
      : "Not in the early-opportunity screen right now.",
    strength: eo && isNum(eo.movementPercent) ? clamp01(Math.abs(eo.movementPercent) / 30) : eo ? 0.25 : 0,
  });
  const avgSpecWin =
    si && si.specialists.length > 0
      ? si.specialists.reduce((sum, s) => sum + s.winRatePercent, 0) / si.specialists.length
      : null;
  rows.push({
    key: "specialist",
    label: "Specialist ideas",
    active: Boolean(si),
    text: si
      ? `${si.specialists.length} specialist${si.specialists.length === 1 ? "" : "s"} ${si.direction}${
          avgSpecWin != null ? ` · avg ${avgSpecWin.toFixed(1)}% win rate` : ""
        } · open return ${isNum(si.openReturnPercent) ? fmtPct(si.openReturnPercent, 1) : "—"}`
      : "No specialist cluster on this asset.",
    strength: si && avgSpecWin != null ? clamp01(avgSpecWin / 80) : si ? 0.4 : 0,
  });
  rows.push({
    key: "trending",
    label: "Trending · 7D",
    active: Boolean(tr),
    text: tr
      ? `${cap(tr.direction)} · ${tr.countBefore}→${tr.traderCount} traders (Δ ${signed(tr.delta, 0)}) · net ${signed(tr.netBefore, 0)}→${signed(tr.netNow, 0)} · open return ${
          isNum(tr.openReturnPercent) ? fmtPct(tr.openReturnPercent, 1) : "—"
        }`
      : "Positioning is not accelerating over 7 days.",
    strength: tr ? clamp01(Math.abs(tr.delta) / Math.max(5, tr.traderCount)) : 0,
  });
  return { rows, openRet };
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
    <section className="flex min-h-0 flex-col rounded-[26px] border border-line bg-panel p-3.5">
      <div className="flex items-center justify-between gap-2 px-1">
        <div>
          <MonoTag>Universe</MonoTag>
          <h2 className="mt-1 font-display text-[16px] font-semibold tracking-tight text-fg">
            Live setups
          </h2>
        </div>
        <span className="font-mono text-[10px] text-mute">{counts.all} loaded</span>
      </div>

      <div className="mt-3 flex h-9 items-center gap-2 rounded-full border border-line bg-[#0e0e10] px-3">
        <Search className="h-3.5 w-3.5 shrink-0 text-mute" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Filter ticker or thesis"
          aria-label="Filter setups"
          className="min-w-0 flex-1 bg-transparent text-[12px] text-fg outline-none placeholder:text-mute"
        />
      </div>

      <div className="-mx-1 mt-2.5 flex flex-wrap gap-1.5 px-1 pb-0.5">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            type="button"
            onClick={() => setFilter(f.key)}
            aria-pressed={filter === f.key}
            className={cx(
              "inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1.5 text-[11px] font-medium leading-none transition",
              filter === f.key
                ? "border-[#f2ede3] bg-[#f2ede3] text-[#111112]"
                : "border-line bg-[#0e0e10] text-dim hover:border-line2 hover:text-fg",
            )}
          >
            {f.label}
            <span className="font-mono text-[9px] opacity-60">{counts[f.key]}</span>
          </button>
        ))}
      </div>

      <div className="scroll-thin mt-2.5 min-h-0 flex-1 space-y-1 overflow-y-auto pr-0.5 lg:max-h-[calc(100vh-270px)]">
        {filtered.length === 0 ? (
          <p className="px-2 py-6 text-center text-[12px] text-mute">
            No setups match this filter in the current snapshot.
          </p>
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
                  "flex w-full items-center gap-2.5 rounded-[15px] border px-2.5 py-2.5 text-left transition",
                  active
                    ? "border-[#4a3c25] bg-[#1b1711]"
                    : "border-transparent hover:border-line hover:bg-[#101012]",
                )}
              >
                <TickerAvatar symbol={a.asset.symbol} size="xs" />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5">
                    <span className="font-display text-[12.5px] font-semibold text-fg">
                      {a.asset.symbol}
                    </span>
                    <span className="truncate font-mono text-[9px] text-mute">{a.asset.name}</span>
                  </span>
                  <span className="mt-0.5 block truncate font-mono text-[9px] uppercase tracking-[0.06em] text-mute">
                    {a.thesisCount > 0 ? `${a.thesisCount} ${a.thesisCount === 1 ? "thesis" : "theses"}` : "No thesis"}
                    {a.topThesis ? ` · ${cap(a.topThesis.side)}` : ""}
                  </span>
                </span>
                <span className="shrink-0 text-right">
                  <span
                    className={cx(
                      "block font-mono text-[11px] font-semibold",
                      !isNum(open) ? "text-mute" : open >= 0 ? "text-[#83deb7]" : "text-[#ff9c96]",
                    )}
                  >
                    {isNum(open) ? fmtPct(open, 1) : "—"}
                  </span>
                  <span className="mt-0.5 block font-mono text-[8px] uppercase tracking-[0.06em] text-mute">
                    {a.regime.regime === "EXIT_LIQUIDITY_TRAP"
                      ? "trap"
                      : a.regime.regime === "STEALTH_ALPHA"
                        ? "stealth"
                        : a.regime.regime === "CROWDED_MOMENTUM"
                          ? "momo"
                          : "neutral"}
                  </span>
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

  const initialAsset =
    assets.find((a) => a.asset.id === initialAssetId) ?? assets[0] ?? null;
  const autoOpen = initialOpen || initialThesisId != null;
  const [selectedId, setSelectedId] = useState<number>(initialAsset?.asset.id ?? 0);
  const selected = useMemo(
    () => assets.find((a) => a.asset.id === selectedId) ?? assets[0] ?? null,
    [assets, selectedId],
  );

  const [universeFilter, setUniverseFilter] = useState<UniverseFilter>("all");
  const [universeQuery, setUniverseQuery] = useState("");

  // Deep links open the Gatekeeper immediately: derive initial UI state from props
  // and let the effect below only perform the async fetch.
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

  // Deep links: /terminal?asset=…&thesis=… opens the Gatekeeper on launch.
  useEffect(() => {
    if (!autoOpen || !initialAsset) return;
    const ctrl = new AbortController();
    const seq = requestSeq.current;
    const sp = new URLSearchParams({ assetId: String(initialAsset.asset.id) });
    if (initialThesisId != null) sp.set("thesisId", String(initialThesisId));
    (async () => {
      try {
        const res = await fetch(`/api/inspect?${sp.toString()}`, {
          cache: "no-store",
          signal: ctrl.signal,
        });
        const json = await res.json().catch(() => null);
        if (ctrl.signal.aborted || seq !== requestSeq.current) return;
        if (!res.ok) {
          setBundleError(json?.error?.message ?? `Could not load this setup (HTTP ${res.status}).`);
        } else {
          setBundle(json as InspectBundle);
        }
      } catch (err) {
        if (ctrl.signal.aborted || seq !== requestSeq.current) return;
        setBundleError(err instanceof Error ? err.message : "Network error while loading the setup.");
      } finally {
        if (!ctrl.signal.aborted && seq === requestSeq.current) setBundleLoading(false);
      }
    })();
    return () => ctrl.abort();
  }, [autoOpen, initialAsset, initialThesisId]);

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
    const withPrice = [...assets]
      .filter((a) => isNum(openReturnFor(a.signals)))
      .sort((a, b) => Math.abs(openReturnFor(b.signals) ?? 0) - Math.abs(openReturnFor(a.signals) ?? 0));
    return withPrice.slice(0, 22);
  }, [assets]);
  const tickerItems = strip.length > 0 ? strip : assets.slice(0, 22);

  if (!selected) {
    return (
      <main className="mx-auto max-w-xl px-4 py-12 sm:px-6">
        <div className="rounded-[28px] border border-line bg-panel p-6">
          <h1 className="font-display text-[19px] font-semibold text-fg">No live setups loaded</h1>
          <p className="mt-2 text-[13px] leading-relaxed text-mute">
            Centaur returned no signal rows for this snapshot. CRUX never fills the terminal with
            placeholder prices — retry when the API is available.
          </p>
        </div>
      </main>
    );
  }

  const openReturn = openReturnFor(selected.signals);
  const prices = priceRefs(selected.signals);
  const { rows: drivers } = buildDrivers(selected);
  const top = selected.topThesis;
  const watched = app.savedAssetIds.includes(selected.asset.id);
  const marketLabel = MARKET_LABEL[assetMarket(selected.asset)];

  const cf = selected.signals.crowdFade;
  const sm = selected.signals.smartMoney;
  const si = selected.signals.specialistIdea;
  const tr = selected.signals.trending;

  const crowdValue = cf
    ? `${cap(cf.direction)} · ${cf.traderCount}`
    : sm
      ? `${cap(sm.crowd.direction)} · ${sm.crowd.eligibleCount}`
      : tr
        ? `${cap(tr.direction)} · ${tr.traderCount}`
        : "—";
  const crowdHint = cf
    ? "traders in Crowd Fade"
    : sm
      ? "crowd cohort, eligible"
      : tr
        ? "traders trending 7D"
        : "no crowd read";
  const leaderValue = sm
    ? `${cap(sm.smart.direction)} · ${sm.smart.eligibleCount}`
    : si
      ? `${cap(si.direction)} · ${si.specialists.length}`
      : "—";
  const leaderHint = sm ? "leaders, eligible" : si ? "specialists clustered" : "no leader read";

  const regimeColor =
    toneForSymbol(selected.asset.symbol);

  function onWatch() {
    const next = toggleSavedAsset(selected.asset.id);
    showToast(next ? "Added to Watchlist" : "Removed from Watchlist", {
      detail: `${selected.asset.symbol} · ${selected.asset.name}`,
      tone: next ? "ok" : "default",
    });
  }

  return (
    <main className="mx-auto max-w-[1320px] px-4 pb-8 pt-3 sm:px-6 lg:px-8 lg:pt-6">
      {/* Heading (desktop) */}
      <div className="hidden flex-wrap items-end justify-between gap-3 lg:flex">
        <div>
          <MonoTag>Terminal · signals, thesis, gate</MonoTag>
          <h1 className="mt-2 font-display text-[30px] font-semibold leading-[1.08] tracking-[-0.025em] text-fg">
            Terminal
          </h1>
          <p className="mt-1.5 max-w-2xl text-[13px] leading-relaxed text-dim">
            A live read of what the crowd and leaders are doing, the strongest structured thesis on
            the asset, and the gate that decides whether it can be armed.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/theses"
            className="inline-flex items-center gap-1.5 rounded-full border border-line bg-panel px-4 py-2 text-[12.5px] font-medium text-fg transition hover:border-line2"
          >
            Explore theses <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
          <button
            type="button"
            onClick={() => openNewThesis()}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#f2ede3] px-4 py-2 text-[12.5px] font-semibold text-[#111112] transition hover:bg-white"
          >
            <Sparkles className="h-3.5 w-3.5 text-[#b47b20]" /> State a belief
          </button>
        </div>
      </div>

      {/* Mobile heading */}
      <div className="pt-1 lg:hidden">
        <MonoTag>Terminal · signals, thesis, gate</MonoTag>
        <h1 className="mt-1.5 font-display text-[26px] font-semibold leading-tight tracking-[-0.025em] text-fg">
          Terminal
        </h1>
      </div>

      {/* Ticker strip */}
      <div className="no-scrollbar -mx-4 mt-3 flex gap-2 overflow-x-auto border-y border-line/70 py-2.5 pr-4 pl-4 sm:-mx-6 sm:px-6 lg:mx-0 lg:mt-4 lg:rounded-full lg:border lg:bg-panel lg:px-2">
        {tickerItems.map((a) => {
          const v = openReturnFor(a.signals);
          const active = a.asset.id === selected.asset.id;
          return (
            <button
              key={a.asset.id}
              type="button"
              onClick={() => setSelectedId(a.asset.id)}
              aria-pressed={active}
              title={`${a.asset.name} · open return since avg entry`}
              className={cx(
                "inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 font-mono text-[11px] transition",
                active
                  ? "bg-[#f2ede3] text-[#111112]"
                  : "text-dim hover:bg-panel2 hover:text-fg",
              )}
            >
              <span className="font-semibold">{a.asset.symbol}</span>
              <span
                className={cx(
                  active
                    ? "opacity-70"
                    : (v ?? 0) >= 0
                      ? "text-[#83deb7]"
                      : "text-[#ff9c96]",
                )}
              >
                {isNum(v) ? fmtPct(v, 1) : "—"}
              </span>
            </button>
          );
        })}
        <span className="ml-auto hidden shrink-0 items-center pr-3 font-mono text-[9px] uppercase tracking-[0.08em] text-mute lg:inline-flex">
          Ticker · open return
        </span>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[292px_minmax(0,1fr)]">
        {/* Desktop universe sidebar */}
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

        {/* Main terminal */}
        <div className="min-w-0 space-y-4">
          {/* Asset header */}
          <section className="relative overflow-hidden rounded-[28px] border border-line bg-[linear-gradient(150deg,#171614_0%,#121213_55%,#101011_100%)] p-4 sm:p-5">
            <span
              aria-hidden
              className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-[#f2c97d]/[0.06] blur-3xl"
            />
            <div className="relative flex items-start gap-3.5">
              <span
                className={cx(
                  "flex h-14 w-14 shrink-0 items-center justify-center rounded-[18px] border bg-gradient-to-br font-mono text-[13px] font-bold tracking-tight",
                  regimeColor,
                )}
              >
                {selected.asset.symbol.slice(0, 4).toUpperCase()}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <h2 className="font-display text-[24px] font-semibold leading-none tracking-[-0.02em] text-fg sm:text-[28px]">
                    {selected.asset.name}
                  </h2>
                  <span className="font-mono text-[12px] font-medium text-mute">
                    {selected.asset.symbol}
                  </span>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <RegimeTag regime={selected.regime.regime} />
                  <span className="rounded-full border border-line bg-black/20 px-2.5 py-1 font-mono text-[9.5px] uppercase tracking-[0.08em] text-mute">
                    {marketLabel}
                  </span>
                  {selected.regime.trapSide && (
                    <span className="rounded-full border border-[#4a2a2a] bg-[#211314] px-2.5 py-1 font-mono text-[9.5px] uppercase tracking-[0.08em] text-[#ff9c96]">
                      trap side · {selected.regime.trapSide}
                    </span>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={onWatch}
                aria-pressed={watched}
                title={watched ? "Remove from Watchlist" : "Add to Watchlist"}
                className={cx(
                  "flex h-10 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-[12px] font-medium transition active:scale-[0.97]",
                  watched
                    ? "border-[#4a3c25] bg-[#1b160f] text-[#f2c97d]"
                    : "border-line bg-black/20 text-dim hover:border-line2 hover:text-fg",
                )}
              >
                <Bookmark className={cx("h-3.5 w-3.5", watched && "fill-[#f2c97d]")} />
                <span className="hidden sm:inline">{watched ? "Watching" : "Watch"}</span>
              </button>
            </div>

            <p className="relative mt-4 max-w-3xl font-display text-[18px] font-medium leading-snug tracking-[-0.01em] text-fg sm:text-[20px]">
              {selected.regime.headline}
            </p>
            <p className="relative mt-1.5 font-mono text-[10px] uppercase tracking-[0.1em] text-mute">
              {selected.regime.label} · asset #{selected.asset.id} ·{" "}
              {selected.regime.flags.smartMoneyDivergence
                ? "leaders vs crowd divergence live"
                : selected.regime.flags.crowdFade
                  ? "crowd fade live"
                  : "Centaur live read"}
            </p>

            {/* Metrics */}
            <div className="relative mt-5 grid grid-cols-2 gap-x-3 gap-y-4 border-t border-line/80 pt-4 sm:grid-cols-4">
              <div>
                <div className="font-mono text-[9px] uppercase tracking-[0.12em] text-mute">
                  Open return
                </div>
                <div
                  className={cx(
                    "mt-1 font-display text-[23px] font-semibold leading-none tracking-tight",
                    !isNum(openReturn) ? "text-mute" : openReturn >= 0 ? "text-[#83deb7]" : "text-[#ff9c96]",
                  )}
                >
                  {isNum(openReturn) ? fmtPct(openReturn, 1) : "—"}
                </div>
                <div className="mt-1 text-[10.5px] text-mute">since avg entry</div>
              </div>
              <div>
                <div className="font-mono text-[9px] uppercase tracking-[0.12em] text-mute">Crowd</div>
                <div className="mt-1 font-display text-[23px] font-semibold leading-none tracking-tight text-fg">
                  {crowdValue}
                </div>
                <div className="mt-1 text-[10.5px] text-mute">{crowdHint}</div>
              </div>
              <div>
                <div className="font-mono text-[9px] uppercase tracking-[0.12em] text-mute">Leaders</div>
                <div className="mt-1 font-display text-[23px] font-semibold leading-none tracking-tight text-fg">
                  {leaderValue}
                </div>
                <div className="mt-1 text-[10.5px] text-mute">{leaderHint}</div>
              </div>
              <div>
                <div className="font-mono text-[9px] uppercase tracking-[0.12em] text-mute">
                  Live theses
                </div>
                <div className="mt-1 font-display text-[23px] font-semibold leading-none tracking-tight text-fg">
                  {selected.thesisCount}
                </div>
                <div className="mt-1 text-[10.5px] text-mute">
                  {top ? `top ${cap(top.side)} · ${fmtCompact(top.backerCount)} backers` : "none structured yet"}
                </div>
              </div>
            </div>

            {/* Price reference + actions */}
            <div className="relative mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line/80 pt-4">
              <div className="min-w-0 text-[11px] leading-relaxed text-mute">
                {isNum(prices.current) ? (
                  <>
                    <span className="font-mono text-fg">{fmtMoney(prices.current)}</span> live quote
                    {isNum(prices.entry) && (
                      <>
                        {" "}· avg entry <span className="font-mono text-dim">{fmtMoney(prices.entry)}</span>
                      </>
                    )}
                    {prices.current != null && <span className="ml-1 font-mono text-[9px]">· Centaur price snapshot</span>}
                  </>
                ) : (
                  "No priced quote in this signal snapshot — CRUX shows “—” instead of inventing a price."
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {top ? (
                  <>
                    <button
                      type="button"
                      onClick={() => void fetchBundle(selected.asset.id, top.id, "thesis")}
                      className="inline-flex items-center gap-1.5 rounded-full border border-line bg-black/20 px-4 py-2.5 text-[12.5px] font-medium text-fg transition hover:border-line2"
                    >
                      Read thesis
                    </button>
                    <button
                      type="button"
                      onClick={() => void fetchBundle(selected.asset.id, top.id, "gate")}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#f2ede3] px-4 py-2.5 text-[12.5px] font-semibold text-[#111112] transition hover:bg-white active:scale-[0.98]"
                    >
                      <ShieldCheck className="h-3.5 w-3.5" /> Open gate
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => openNewThesis()}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#f2ede3] px-4 py-2.5 text-[12.5px] font-semibold text-[#111112] transition hover:bg-white"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-[#b47b20]" /> State a belief on {selected.asset.symbol}
                  </button>
                )}
              </div>
            </div>
          </section>

          {/* Signal profile + thesis */}
          <div className="grid gap-4 xl:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]">
            {/* Signal profile */}
            <section className="rounded-[26px] border border-line bg-panel p-4 sm:p-5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <MonoTag>Signal profile</MonoTag>
                  <h3 className="mt-1 font-display text-[18px] font-semibold tracking-tight text-fg">
                    What Centaur sees
                  </h3>
                </div>
                <span className="rounded-full border border-line bg-[#0e0e10] px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.08em] text-mute">
                  live inputs
                </span>
              </div>
              <p className="mt-2 text-[11.5px] leading-relaxed text-mute">
                Five live views, shown only when the asset is flagged. Bars normalize each view&apos;s
                own real input — crowd net per trader, leader gap, move %, specialist win rate and
                7D trader delta. This is not a price chart.
              </p>
              <div className="mt-3 divide-y divide-line">
                {drivers.map((d) => (
                  <div key={d.key} className="py-3 first:pt-1 last:pb-0">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={cx(
                          "text-[12px] font-semibold",
                          d.active ? "text-fg" : "text-mute",
                        )}
                      >
                        {d.label}
                      </span>
                      {d.active ? (
                        <span className="inline-flex items-center gap-1 font-mono text-[9px] uppercase tracking-[0.08em] text-[#83deb7]">
                          <Check className="h-3 w-3" /> flagged
                        </span>
                      ) : (
                        <span className="font-mono text-[9px] uppercase tracking-[0.08em] text-mute/70">
                          not flagged
                        </span>
                      )}
                    </div>
                    <p
                      className={cx(
                        "mt-1 text-[12px] leading-relaxed",
                        d.active ? "text-dim" : "text-mute/80",
                      )}
                    >
                      {d.text}
                    </p>
                    {d.active && (
                      <div className="mt-2 flex items-center gap-2">
                        <div className="h-1 flex-1 overflow-hidden rounded-full bg-line/70">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#f2c97d]/70 to-[#f2ede3]"
                            style={{ width: `${Math.max(6, d.strength * 100)}%` }}
                          />
                        </div>
                        <span className="w-8 text-right font-mono text-[9px] text-mute">
                          {Math.round(d.strength * 100)}
                        </span>
                      </div>
                    )}
                  </div>
                ))}
              </div>
              {primarySignalLine(selected) && (
                <p className="mt-3 border-t border-line pt-3 font-mono text-[9.5px] uppercase leading-relaxed tracking-[0.06em] text-mute">
                  {primarySignalLine(selected)}
                </p>
              )}
            </section>

            {/* Thesis + gate */}
            <section className="flex flex-col rounded-[26px] border border-line bg-panel p-4 sm:p-5">
              {top ? (
                <>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <MonoTag>Top live thesis · #{top.id}</MonoTag>
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        <SideChip side={top.side} />
                        <span className="rounded-full border border-line bg-[#0e0e10] px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.08em] text-mute">
                          {top.category ?? "Thesis"}
                        </span>
                        {top.horizon && (
                          <span className="rounded-full border border-line bg-[#0e0e10] px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.08em] text-mute">
                            {top.horizon}
                          </span>
                        )}
                        {top.hasDebate && (
                          <span className="rounded-full border border-[#2b3448] bg-[#161c28] px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.08em] text-[#9bbcff]">
                            debate
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      <div className="font-display text-[20px] font-semibold leading-none text-fg">
                        {fmtCompact(top.backerCount)}
                      </div>
                      <div className="mt-1 font-mono text-[8.5px] uppercase tracking-[0.1em] text-mute">
                        backers
                      </div>
                    </div>
                  </div>

                  <h3 className="mt-4 font-display text-[21px] font-semibold leading-[1.22] tracking-[-0.015em] text-fg sm:text-[23px]">
                    {top.title}
                  </h3>
                  <p className="mt-2.5 text-[13px] leading-relaxed text-dim">{top.statement}</p>

                  <div className="mt-4 space-y-2.5">
                    {top.mustBeTrue && (
                      <div className="rounded-[16px] border border-line bg-[#0e0e10] p-3.5">
                        <div className="font-mono text-[9px] uppercase tracking-[0.14em] text-[#83deb7]">
                          Must be true
                        </div>
                        <p className="mt-1.5 text-[12.5px] leading-relaxed text-fg/90">{top.mustBeTrue}</p>
                      </div>
                    )}
                    {top.wrongIf && (
                      <div className="rounded-[16px] border border-[#3e2626] bg-[#201415] p-3.5">
                        <div className="flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.14em] text-[#ff9c96]">
                          <Target className="h-3 w-3" /> Wrong if · kill-switch trigger
                        </div>
                        <p className="mt-1.5 text-[12.5px] leading-relaxed text-[#f0c7c3]">{top.wrongIf}</p>
                      </div>
                    )}
                  </div>

                  <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[10px] text-mute">
                    <span>{fmtCompact(top.voices)} voices</span>
                    <span>importance {Math.round(top.importance)}</span>
                    <span className="text-[#83deb7]">{top.status}</span>
                    {selected.thesisCount > 1 && (
                      <span>+{selected.thesisCount - 1} more live theses on {selected.asset.symbol}</span>
                    )}
                  </div>

                  <div className="mt-auto grid grid-cols-2 gap-2 pt-5">
                    <button
                      type="button"
                      onClick={() => void fetchBundle(selected.asset.id, top.id, "thesis")}
                      className="rounded-full border border-line bg-[#0e0e10] px-4 py-3 text-[12.5px] font-semibold text-fg transition hover:border-line2"
                    >
                      Explore thesis
                    </button>
                    <button
                      type="button"
                      onClick={() => void fetchBundle(selected.asset.id, top.id, "overview")}
                      className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#f2ede3] px-4 py-3 text-[12.5px] font-semibold text-[#111112] transition hover:bg-white active:scale-[0.98]"
                    >
                      Open Gatekeeper <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </>
              ) : (
                <div className="flex flex-1 flex-col">
                  <MonoTag>Structured thesis</MonoTag>
                  <h3 className="mt-2 font-display text-[20px] font-semibold leading-snug tracking-tight text-fg">
                    No live thesis on {selected.asset.symbol} yet
                  </h3>
                  <p className="mt-2 text-[13px] leading-relaxed text-dim">
                    There is nothing to arm on this asset right now. The signals still show which side
                    is crowded — and if you have a view, state it and CRUX will search live Centaur
                    theses for the closest match.
                  </p>
                  <div className="mt-auto flex flex-wrap gap-2 pt-5">
                    <button
                      type="button"
                      onClick={() => openNewThesis()}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#f2ede3] px-4 py-2.5 text-[12.5px] font-semibold text-[#111112] transition hover:bg-white"
                    >
                      <Sparkles className="h-3.5 w-3.5 text-[#b47b20]" /> State a belief
                    </button>
                    <Link
                      href="/theses"
                      className="inline-flex items-center gap-1.5 rounded-full border border-line px-4 py-2.5 text-[12.5px] font-medium text-fg transition hover:border-line2"
                    >
                      Explore live theses <ArrowUpRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              )}
            </section>
          </div>

          {/* Rules strip */}
          <section className="flex flex-wrap items-center justify-between gap-3 rounded-[22px] border border-line bg-panel px-4 py-3.5">
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#4a3c25] bg-[#1b160f] text-[#f2c97d]">
                <ShieldCheck className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[12.5px] font-semibold text-fg">
                    Your gate · {rulesLabel(rules.presetId)}
                  </span>
                  <span className="font-mono text-[9px] uppercase tracking-[0.08em] text-mute">
                    saved on this device
                  </span>
                </div>
                <p className="mt-0.5 truncate text-[11.5px] text-mute">{rulesSummary(rules.policy)}</p>
              </div>
            </div>
            <Link
              href="/portfolio?tab=rules"
              className="inline-flex shrink-0 items-center gap-1 text-[12px] font-medium text-[#f2c97d] hover:underline"
            >
              Tune rules <ChevronRight className="h-3.5 w-3.5" />
            </Link>
          </section>

          {/* Mobile universe list */}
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

      {/* Gatekeeper sheet */}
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
          onActionComplete={() => {
            router.refresh();
          }}
        />
      )}
    </main>
  );
}
