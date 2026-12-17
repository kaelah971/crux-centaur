"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  ChevronRight,
  Flame,
  Plus,
  Sparkles,
  Target,
} from "lucide-react";
import { useAppState } from "@/lib/app-store";
import { buildChecklist } from "@/lib/checklist";
import { rulesLabel, useRules } from "@/lib/rules-store";
import { assetMarket, thesisHref, type MarketId } from "@/lib/thesis-view";
import { openAlerts, openNewThesis, openXConnect } from "@/lib/ui-store";
import type { ChartResponse, ChartTf, MarketOverview } from "@/lib/market-types";
import { cx } from "@/components/ui";
import { MonoTag, RegimeTag, TickerAvatar, UnderlineTabs } from "./primitives";
import { MarketAreaChart, Sparkline, ThemeBarSpark, fmtPrice, fmtSignedPct, toneClass } from "./Charts";
import { ThesisCard } from "./ThesisCard";
import { TradeCard } from "./TradeCard";
import { BookMonitor } from "./BookMonitor";
import { TraderReplayPanel } from "./TraderReplayPanel";
import type { AssetPositionSummary } from "@/lib/types";
import type { FeedThesis, MarketStat, PulseData, TrapLite } from "@/lib/feed";

export type HomeTab = "today" | "overview" | "recap" | "replay";
const CHART_TFS: ChartTf[] = ["1D", "1W", "1M", "1Y"];

function shortDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" }).format(d);
}

function ChecklistCompact({
  checklist,
}: {
  checklist: ReturnType<typeof buildChecklist>;
}) {
  if (checklist.doneCount >= checklist.total) return null;
  const pending = checklist.steps.filter((s) => !s.done);
  return (
    <section className="rounded-[22px] border border-line bg-panel p-4">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-[15px] font-semibold tracking-tight text-fg">Get started</h2>
        <span className="font-mono text-[10px] text-mute">
          {checklist.doneCount}/{checklist.total}
        </span>
      </div>
      <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-line">
        <div
          className="h-full rounded-full bg-[#5b48f5] transition-all"
          style={{ width: `${(checklist.doneCount / checklist.total) * 100}%` }}
        />
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {pending.map((step) =>
          step.key === "connect-x" ? (
            <button
              key={step.key}
              type="button"
              onClick={() => openXConnect("checklist")}
              className="inline-flex items-center gap-1 rounded-full border border-line bg-panel2 px-3 py-1.5 text-[11.5px] font-semibold text-fg transition hover:border-line2"
            >
              <Plus className="h-3 w-3 text-[#5b48f5]" /> {step.label}
            </button>
          ) : step.key === "belief" ? (
            <button
              key={step.key}
              type="button"
              onClick={() => openNewThesis()}
              className="inline-flex items-center gap-1 rounded-full border border-line bg-panel2 px-3 py-1.5 text-[11.5px] font-semibold text-fg transition hover:border-line2"
            >
              <Sparkles className="h-3 w-3 text-[#5b48f5]" /> {step.label}
            </button>
          ) : (
            <Link
              key={step.key}
              href={step.href ?? "/terminal"}
              className="inline-flex items-center gap-1 rounded-full border border-line bg-panel2 px-3 py-1.5 text-[11.5px] font-semibold text-fg transition hover:border-line2"
            >
              {step.label} <ChevronRight className="h-3 w-3 text-mute" />
            </Link>
          ),
        )}
      </div>
    </section>
  );
}

function MoverCardWithSpark({
  q,
  spark,
}: {
  q: { assetId: number; symbol: string; name: string; price: number; changePct: number };
  spark?: number[];
}) {
  return (
    <Link
      href={`/terminal?asset=${q.assetId}`}
      className="flex min-w-[168px] shrink-0 flex-col rounded-[18px] border border-line bg-panel p-3 transition hover:border-line2 sm:min-w-0"
    >
      <div className="flex items-center gap-2">
        <TickerAvatar symbol={q.symbol} size="xs" />
        <div className="min-w-0 flex-1">
          <div className="font-display text-[12.5px] font-semibold leading-none text-fg">{q.symbol}</div>
          <div className="mt-1 truncate text-[10px] text-mute">{q.name}</div>
        </div>
      </div>
      <div className="mt-2.5 flex items-end justify-between gap-2">
        <div>
          <div className="font-mono text-[11.5px] font-medium text-fg">{fmtPrice(q.price)}</div>
          <div className={cx("mt-0.5 font-mono text-[11px] font-semibold", toneClass(q.changePct))}>
            {fmtSignedPct(q.changePct)}
          </div>
        </div>
        {spark && spark.length > 1 && <Sparkline values={spark} width={58} height={24} />}
      </div>
    </Link>
  );
}

export function HomeClient({
  pulse,
  theses,
  marketStats,
  topTraps,
  stats,
  nowIso,
  initialName,
  hero,
  todayTrade,
  todayPositions,
  initialTab = "overview",
}: {
  pulse: PulseData;
  theses: FeedThesis[];
  marketStats: MarketStat[];
  topTraps: TrapLite[];
  stats: {
    trapsBlocked: number;
    ticketsArmed: number;
    overrides: number;
    killSwitchesFired: number;
    activeTickets: number;
  };
  nowIso: string;
  initialName: string;
  hero: { assetId: number; symbol: string; name: string; refEntry: number | null };
  todayTrade: FeedThesis | null;
  todayPositions: AssetPositionSummary | null;
  initialTab?: HomeTab;
}) {
  const app = useAppState();
  const rules = useRules();
  const profile = app.profile;
  const [tab, setTab] = useState<HomeTab>(initialTab);
  const [marketSel, setMarketSel] = useState<"auto" | "all" | "foryou" | MarketId>("auto");
  const [overview, setOverview] = useState<MarketOverview | null>(null);
  const [overviewError, setOverviewError] = useState(false);
  const [tf, setTf] = useState<ChartTf>("1D");
  const [chartByKey, setChartByKey] = useState<{ key: string; data: ChartResponse | null; error?: boolean } | null>(null);

  useEffect(() => {
    const ctrl = new AbortController();
    fetch("/api/market/overview", { signal: ctrl.signal, cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) throw new Error("overview failed");
        const json = (await res.json()) as MarketOverview;
        if (json && json.quotes) setOverview(json);
        else setOverviewError(true);
      })
      .catch((err: unknown) => {
        if ((err as { name?: string })?.name === "AbortError") return;
        setOverviewError(true);
      });
    return () => ctrl.abort();
  }, []);

  const chartKey = `${hero.assetId}:${tf}`;
  useEffect(() => {
    const ctrl = new AbortController();
    const key = `${hero.assetId}:${tf}`;
    fetch(`/api/market/chart?assetId=${hero.assetId}&tf=${tf}`, { signal: ctrl.signal, cache: "no-store" })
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
  }, [hero.assetId, tf]);

  const chart = chartByKey?.key === chartKey ? chartByKey : null;

  function selectTab(next: HomeTab) {
    setTab(next);
    try {
      const url = new URL(window.location.href);
      if (next === "overview") url.searchParams.delete("tab");
      else url.searchParams.set("tab", next);
      window.history.replaceState(null, "", url.toString());
    } catch {
      // ignore history failures
    }
  }
  const displayName = app.hydrated ? profile.name || "Explorer" : initialName;
  const tuned = profile.mode === "tuned" && profile.markets.length > 0;
  const activeMarket = marketSel === "auto" ? (tuned ? "foryou" : "all") : marketSel;

  const filtered = useMemo(() => {
    if (activeMarket === "all") return theses;
    if (activeMarket === "foryou") return theses.filter((t) => profile.markets.includes(assetMarket(t.asset)));
    return theses.filter((t) => assetMarket(t.asset) === activeMarket);
  }, [activeMarket, profile.markets, theses]);

  const latest = useMemo(() => {
    return [...filtered]
      .sort((a, b) => {
        const ta = new Date(a.thesis.lastSupportAt ?? a.thesis.firstVoicedAt ?? 0).getTime();
        const tb = new Date(b.thesis.lastSupportAt ?? b.thesis.firstVoicedAt ?? 0).getTime();
        if (tb !== ta) return tb - ta;
        return b.thesis.importance - a.thesis.importance;
      })
      .slice(0, 4);
  }, [filtered]);

  // Today's Trade Card is chosen + hydrated on the server with live open interest.
  const cardTrade = todayTrade;

  const checklist = buildChecklist({
    hasX: Boolean(profile.handle),
    createdCount: app.created.length,
    ticketsArmed: stats.ticketsArmed,
    activeTickets: stats.activeTickets,
    rulesStored: rules.stored,
  });

  const liveChart = chart?.data ?? null;
  const livePrice = liveChart?.price ?? overview?.quotes[String(hero.assetId)]?.price ?? null;
  const liveChange = liveChart?.changePct ?? overview?.quotes[String(hero.assetId)]?.changePct ?? null;
  const breadth = overview?.breadth;
  // Headline describes the whole live tape (advancers/decliners and average move);
  // the chart is labelled separately with the hero market it is plotting.
  const headlineMove = breadth?.avgChangePct ?? liveChange ?? null;
  const headlineLabel =
    headlineMove == null ? "mixed" : headlineMove > 0.25 ? "bullish" : headlineMove < -0.25 ? "bearish" : "mixed";
  const headlineAccent =
    headlineLabel === "bullish"
      ? "text-[#0a8f68]"
      : headlineLabel === "bearish"
        ? "text-[#d23c50]"
        : "text-[#5b48f5]";
  const headlineWord = headlineLabel === "bullish" ? "bullish." : headlineLabel === "bearish" ? "bearish." : "mixed.";
  const movers = useMemo(() => {
    if (!overview) return [];
    const qById = overview.quotes;
    return [...overview.gainers.slice(0, 3), ...overview.losers.slice(0, 3)].map((m) => ({
      ...m,
      spark: qById[String(m.assetId)]?.spark,
    }));
  }, [overview]);

  const themes = overview?.themes.filter((t) => t.changePct != null) ?? [];

  return (
    <main className="mx-auto max-w-[1280px] px-4 pb-8 pt-4 sm:px-6 lg:px-8 lg:pt-6">
      {/* Greeting */}
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          <MonoTag>{shortDate(nowIso)}</MonoTag>
          <h1 className="mt-1.5 font-display text-[27px] font-semibold leading-[1.06] tracking-[-0.025em] text-fg sm:text-[32px]">
            Hello, {displayName}.
          </h1>
        </div>
        <div className="hidden items-center gap-2 lg:flex">
          <Link
            href="/portfolio?tab=rules"
            className="inline-flex items-center gap-1.5 rounded-full border border-line bg-panel px-3.5 py-2 text-[12px] font-medium text-fg transition hover:border-line2"
          >
            <Target className="h-3.5 w-3.5 text-[#5b48f5]" /> {rulesLabel(rules.presetId)}
          </Link>
          <button
            type="button"
            onClick={() => openNewThesis()}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#5b48f5] px-4 py-2 text-[12.5px] font-semibold text-white transition hover:bg-[#4a38e0]"
          >
            <Plus className="h-3.5 w-3.5" /> State a belief
          </button>
        </div>
      </div>

      {/* Universe chips */}
      <div className="no-scrollbar -mx-4 mt-4 flex items-center gap-2 overflow-x-auto px-4 pb-0.5 sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0">
        {tuned && (
          <button
            type="button"
            onClick={() => setMarketSel("foryou")}
            className={cx(
              "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-2 text-[12.5px] font-medium leading-none transition",
              activeMarket === "foryou"
                ? "border-[#5b48f5] bg-[#5b48f5] text-white"
                : "border-line bg-panel text-fg hover:border-line2",
            )}
          >
            <Sparkles className="h-3.5 w-3.5" /> For you
          </button>
        )}
        <button
          type="button"
          onClick={() => setMarketSel("all")}
          className={cx(
            "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-2 text-[12.5px] font-medium leading-none transition",
            activeMarket === "all"
              ? "border-[#5b48f5] bg-[#5b48f5] text-white"
              : "border-line bg-panel text-fg hover:border-line2",
          )}
        >
          All <span className="font-mono text-[10px] opacity-70">{pulse.total}</span>
        </button>
        {marketStats.map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => setMarketSel(m.id)}
            className={cx(
              "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-2 text-[12.5px] font-medium leading-none transition",
              activeMarket === m.id
                ? "border-[#5b48f5] bg-[#5b48f5] text-white"
                : "border-line bg-panel text-fg hover:border-line2",
            )}
          >
            {m.label} <span className="font-mono text-[10px] opacity-60">{m.count}</span>
          </button>
        ))}
      </div>

      <UnderlineTabs<HomeTab>
        className="mt-4"
        items={[
          { key: "overview", label: "Market tape" },
          { key: "replay", label: "Trader replay" },
          { key: "recap", label: "Daily recap" },
          { key: "today", label: "Today" },
        ]}
        value={tab}
        onChange={selectTab}
      />

      {tab === "today" ? (
        /* --------------------------------- TODAY ---------------------------------- */
        <div className="mt-4 space-y-5">
          <BookMonitor onOpenAlerts={openAlerts} />

          {cardTrade ? (
            <section>
              <div className="mb-2.5 flex items-center justify-between gap-2">
                <MonoTag>Today&apos;s trade card</MonoTag>
                <Link
                  href="/theses"
                  className="inline-flex items-center gap-1 text-[12px] font-medium text-dim transition hover:text-fg"
                >
                  All live theses <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
              <TradeCard
                asset={cardTrade.asset}
                thesis={cardTrade.thesis}
                regime={cardTrade.item?.regime ?? null}
                signals={cardTrade.item?.signals ?? null}
                backerCount={cardTrade.thesis.backerCount}
                positions={todayPositions}
                eyebrow="Today's trade card"
                ctaHref={`/trade?asset=${cardTrade.asset.id}&thesis=${cardTrade.thesis.id}`}
                ctaLabel="Open trade card"
              />
            </section>
          ) : null}

          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_312px]">
            <div className="min-w-0 space-y-5">
              <section>
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display text-[18px] font-semibold tracking-tight text-fg">
                    Latest live theses
                  </h2>
                  <span className="font-mono text-[9.5px] uppercase tracking-[0.1em] text-mute">
                    {latest.length} newest in view · live Centaur
                  </span>
                </div>
                {latest.length === 0 ? (
                  <div className="mt-2.5 rounded-[20px] border border-dashed border-line2 bg-panel px-4 py-6 text-center text-[12.5px] text-mute">
                    No live theses in this universe.{" "}
                    <button
                      type="button"
                      onClick={() => setMarketSel("all")}
                      className="font-semibold text-[#5b48f5]"
                    >
                      Show all markets
                    </button>
                  </div>
                ) : (
                  <div className="mt-2.5 grid gap-2.5 xl:grid-cols-2">
                    {latest.slice(0, 4).map(({ thesis, asset, item }) => (
                      <ThesisCard
                        key={thesis.id}
                        thesis={thesis}
                        asset={asset}
                        item={item}
                        nowIso={nowIso}
                        variant="feed"
                      />
                    ))}
                  </div>
                )}
              </section>
            </div>

            <aside className="hidden min-w-0 space-y-4 lg:block">
              <ChecklistCompact checklist={checklist} />

              <section className="rounded-[22px] border border-line bg-panel p-4">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-[15px] font-semibold tracking-tight text-fg">
                    Your loop
                  </h2>
                  <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-mute">
                    paper only
                  </span>
                </div>
                <ol className="mt-2.5 space-y-2 text-[12px] leading-relaxed text-dim">
                  <li className="flex gap-2">
                    <span className="font-mono text-[10px] font-bold text-[#5b48f5]">01</span>
                    <span>
                      State a belief → CRUX maps it to a live thesis with a clear invalidation rule.
                    </span>
                  </li>
                  <li className="flex gap-2">
                    <span className="font-mono text-[10px] font-bold text-[#5b48f5]">02</span>
                    <span>Your saved rules approve or block the trade with real numbers.</span>
                  </li>
                  <li className="flex gap-2">
                    <span className="font-mono text-[10px] font-bold text-[#5b48f5]">03</span>
                    <span>
                      Track a paper position → CRUX watches backers, holdings and the invalidation
                      rule.
                    </span>
                  </li>
                </ol>
                <div className="mt-3 flex flex-wrap gap-x-3 gap-y-2 border-t border-line pt-3">
                  <Link
                    href="/portfolio?tab=holdings"
                    className="inline-flex items-center gap-1 text-[12px] font-medium text-[#5b48f5] hover:underline"
                  >
                    Why do I still hold this? <ArrowUpRight className="h-3 w-3" />
                  </Link>
                  <Link
                    href="/portfolio?tab=track"
                    className="inline-flex items-center gap-1 text-[12px] font-medium text-[#5b48f5] hover:underline"
                  >
                    Paper track record <ArrowRight className="h-3 w-3" />
                  </Link>
                  <Link
                    href="/app?tab=replay"
                    className="inline-flex items-center gap-1 text-[12px] font-medium text-[#5b48f5] hover:underline"
                  >
                    Replay a trader&apos;s calls <ArrowRight className="h-3 w-3" />
                  </Link>
                  <Link
                    href="/portfolio?tab=ledger"
                    className="inline-flex items-center gap-1 text-[12px] font-medium text-mute transition hover:text-fg"
                  >
                    Decision log <ChevronRight className="h-3 w-3" />
                  </Link>
                </div>
              </section>

              <Link
                href="/portfolio?tab=rules"
                className="flex items-center justify-between gap-2 rounded-[18px] border border-line bg-panel px-4 py-3 transition hover:border-line2"
              >
                <span className="flex items-center gap-2 text-[12.5px] font-medium text-fg">
                  <Target className="h-3.5 w-3.5 text-[#5b48f5]" /> Rules · {rulesLabel(rules.presetId)}
                </span>
                <ChevronRight className="h-3.5 w-3.5 text-mute" />
              </Link>
            </aside>
          </div>
        </div>
      ) : tab === "overview" ? (
        <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_312px]">
          <div className="min-w-0 space-y-5">
            {/* Live market hero */}
            <section className="overflow-hidden rounded-[26px] border border-line bg-[linear-gradient(160deg,#ffffff_0%,#faf9ff_55%,#f1efff_100%)]">
              <div className="flex flex-wrap items-start justify-between gap-2 px-4 pt-4 sm:px-5 sm:pt-5">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 font-mono text-[9.5px] uppercase tracking-[0.12em] text-mute">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#0a8f68]" />
                    Live market · {shortDate(overview?.generatedAt ?? nowIso)}
                  </div>
                  <h2 className="mt-2 font-display text-[27px] font-semibold leading-[1.05] tracking-[-0.025em] text-fg sm:text-[34px]">
                    The market is{" "}
                    <span className={headlineAccent}>{overview ? headlineWord : "live…"}</span>
                  </h2>
                  {breadth && (
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-mute">
                      <span>
                        <b className="font-semibold text-[#0a8f68]">{breadth.advancers} up</b> ·{" "}
                        <b className="font-semibold text-[#d23c50]">{breadth.decliners} down</b>
                      </span>
                      {breadth.avgChangePct != null && (
                        <span className={cx("font-mono font-semibold", toneClass(breadth.avgChangePct))}>
                          {fmtSignedPct(breadth.avgChangePct)} avg
                        </span>
                      )}
                    </div>
                  )}
                </div>
                <div className="text-right">
                  <div className="font-mono text-[10px] uppercase tracking-[0.1em] text-mute">
                    {hero.symbol} · {hero.name}
                  </div>
                  <div className="mt-1 flex items-baseline justify-end gap-2">
                    <span className="font-display text-[24px] font-semibold leading-none tracking-tight text-fg">
                      {fmtPrice(livePrice)}
                    </span>
                    <span className={cx("font-mono text-[12.5px] font-semibold", toneClass(liveChange))}>
                      {fmtSignedPct(liveChange)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Range chips */}
              <div className="mt-3 flex items-center gap-1.5 px-4 sm:px-5">
                {CHART_TFS.map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setTf(r)}
                    className={cx(
                      "rounded-full px-3 py-1.5 font-mono text-[10.5px] font-semibold transition",
                      tf === r ? "bg-[#17142b] text-white" : "text-mute hover:bg-panel2 hover:text-fg",
                    )}
                  >
                    {r}
                  </button>
                ))}
                <span className="ml-auto font-mono text-[9px] uppercase tracking-[0.08em] text-mute/70">
                  {liveChart?.source ?? "live prices"}
                </span>
              </div>

              <div className="px-2 pb-2 pt-1 sm:px-3">
                {chart?.error ? (
                  <div className="flex h-[210px] flex-col items-center justify-center gap-1 rounded-[18px] bg-panel2 px-4 text-center">
                    <span className="text-[13px] font-medium text-fg">Live chart unavailable</span>
                    <span className="text-[11.5px] text-mute">Market price provider did not return candles. Try another range.</span>
                  </div>
                ) : liveChart ? (
                  <MarketAreaChart candles={liveChart.candles} height={210} />
                ) : (
                  <div className="h-[210px] animate-pulse rounded-[18px] bg-panel2" />
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line/80 bg-white/55 px-4 py-3 sm:px-5">
                <div className="flex min-w-0 items-center gap-2 text-[11.5px] text-mute">
                  <Flame className="h-3.5 w-3.5 shrink-0 text-[#d23c50]" />
                  <span className="truncate">
                    Centaur tape: <b className="font-semibold text-fg">{pulse.trapCount} crowded</b> of{" "}
                    {pulse.total} flagged setups
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Link
                    href="/terminal"
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#5b48f5] px-3.5 py-2 text-[12px] font-semibold text-white transition hover:bg-[#4a38e0]"
                  >
                    Terminal <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                  <Link
                    href="/theses"
                    className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-3.5 py-2 text-[12px] font-medium text-fg transition hover:border-line2"
                  >
                    Theses
                  </Link>
                </div>
              </div>
            </section>

            {/* Compact checklist on mobile */}
            {checklist.doneCount < checklist.total && (
              <div className="lg:hidden">
                <ChecklistCompact checklist={checklist} />
              </div>
            )}

            {/* Top movers */}
            {(movers.length > 0 || !overviewError) && (
              <section>
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display text-[18px] font-semibold tracking-tight text-fg">Top movers</h2>
                  <span className="font-mono text-[9.5px] uppercase tracking-[0.1em] text-mute">24h · live</span>
                </div>
                <div className="no-scrollbar -mx-4 mt-2.5 flex gap-2.5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:grid sm:grid-cols-3 sm:overflow-visible sm:px-0">
                  {overview
                    ? movers.map((m) => <MoverCardWithSpark key={m.assetId} q={m} spark={m.spark} />)
                    : overviewError
                      ? null
                      : [0, 1, 2, 3, 4, 5].map((i) => (
                          <div key={i} className="h-[96px] min-w-[168px] animate-pulse rounded-[18px] border border-line bg-panel sm:min-w-0" />
                        ))}
                </div>
                {overviewError && (
                  <p className="mt-2 text-[12px] text-mute">Live quotes are unavailable right now.</p>
                )}
              </section>
            )}

            {/* Latest theses */}
            <section>
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-[18px] font-semibold tracking-tight text-fg">Latest theses</h2>
                <Link href="/theses" className="inline-flex items-center gap-1 text-[12px] font-medium text-mute transition hover:text-fg">
                  See all <ArrowRight className="h-3 w-3" />
                </Link>
              </div>
              {latest.length === 0 ? (
                <div className="mt-2.5 rounded-[20px] border border-dashed border-line2 bg-panel px-4 py-6 text-center text-[12.5px] text-mute">
                  No live theses in this universe.{" "}
                  <button type="button" onClick={() => setMarketSel("all")} className="font-semibold text-[#5b48f5]">
                    Show all markets
                  </button>
                </div>
              ) : (
                <div className="mt-2.5 grid gap-2.5 xl:grid-cols-2">
                  {latest.slice(0, 4).map(({ thesis, asset, item }) => (
                    <ThesisCard key={thesis.id} thesis={thesis} asset={asset} item={item} nowIso={nowIso} variant="feed" />
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Right rail */}
          <aside className="hidden min-w-0 space-y-4 lg:block">
            <ChecklistCompact checklist={checklist} />

            <section className="rounded-[22px] border border-line bg-panel p-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-[15px] font-semibold tracking-tight text-fg">Themes · 24h</h2>
                <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-mute">equal-weight</span>
              </div>
              <div className="mt-2.5 space-y-2.5">
                {overview
                  ? themes.length > 0
                    ? themes.map((t) => (
                        <div key={t.id} className="flex items-center gap-2.5">
                          <span className="w-[112px] shrink-0 truncate text-[12.5px] font-medium text-fg">{t.label}</span>
                          <span className={cx("w-[54px] shrink-0 text-right font-mono text-[11.5px] font-semibold", toneClass(t.changePct))}>
                            {fmtSignedPct(t.changePct)}
                          </span>
                          <ThemeBarSpark bars={t.bars} />
                        </div>
                      ))
                    : (
                      <p className="text-[12px] text-mute">Theme quotes unavailable right now.</p>
                    )
                  : overviewError
                    ? <p className="text-[12px] text-mute">Themes unavailable right now.</p>
                    : [0, 1, 2, 3, 4].map((i) => <div key={i} className="h-4 animate-pulse rounded-full bg-panel2" />)}
              </div>
              <div className="mt-3 border-t border-line pt-2.5 font-mono text-[9px] uppercase tracking-[0.08em] text-mute/80">
                Live price moves · Centaur live-thesis baskets
              </div>
            </section>

            <Link
              href="/portfolio?tab=rules"
              className="flex items-center justify-between gap-2 rounded-[18px] border border-line bg-panel px-4 py-3 transition hover:border-line2"
            >
              <span className="flex items-center gap-2 text-[12.5px] font-medium text-fg">
                <Target className="h-3.5 w-3.5 text-[#5b48f5]" /> Rules · {rulesLabel(rules.presetId)}
              </span>
              <ChevronRight className="h-3.5 w-3.5 text-mute" />
            </Link>
          </aside>
        </div>
      ) : tab === "replay" ? (
        /* ------------------------------- TRADER REPLAY ------------------------------ */
        <div className="mt-4 space-y-4">
          <TraderReplayPanel />
        </div>
      ) : (
        /* -------------------------------- DAILY RECAP ------------------------------- */
        <div className="mt-4 space-y-4">
          <section className="rounded-[26px] border border-line bg-[linear-gradient(160deg,#ffffff_0%,#faf9ff_55%,#f1efff_100%)] p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <MonoTag>Daily recap · {shortDate(nowIso)}</MonoTag>
              <span className="font-mono text-[9.5px] uppercase tracking-[0.1em] text-mute">Centaur API v2</span>
            </div>
            <h2 className="mt-2.5 max-w-3xl font-display text-[27px] font-semibold leading-[1.08] tracking-[-0.025em] text-fg sm:text-[34px]">
              {pulse.headline}
            </h2>
            <p className="mt-2 max-w-2xl text-[13px] leading-relaxed text-dim">{pulse.summary}</p>
            <div className="mt-5 grid gap-2.5 sm:grid-cols-3">
              {[
                { label: "Crowd", value: `${pulse.crowdSetups} setups`, sub: "in Crowd Fade" },
                { label: "Leaders", value: `${pulse.smartRows} reads`, sub: "leaders vs crowd" },
                { label: "Universe", value: `${pulse.total} flagged`, sub: `${pulse.trapCount} crowded · ${pulse.stealthCount} stealth` },
              ].map((s) => (
                <div key={s.label} className="rounded-[18px] border border-line bg-white p-3.5">
                  <div className="font-mono text-[9px] uppercase tracking-[0.12em] text-mute">{s.label}</div>
                  <div className="mt-1 font-display text-[20px] font-semibold leading-none tracking-tight text-fg">{s.value}</div>
                  <div className="mt-1.5 text-[11.5px] text-mute">{s.sub}</div>
                </div>
              ))}
            </div>
          </section>

          <div className="grid gap-4 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
            <section className="rounded-[24px] border border-line bg-panel p-4 sm:p-5">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-[18px] font-semibold tracking-tight text-fg">Crowded trades</h2>
                <Link href="/terminal" className="text-[12px] font-medium text-mute transition hover:text-fg">
                  Terminal
                </Link>
              </div>
              <div className="mt-1.5 divide-y divide-line">
                {topTraps.map((t) => (
                  <Link
                    key={t.asset.id}
                    href={t.thesisId ? thesisHref(t.asset.id, t.thesisId) : `/terminal?asset=${t.asset.id}`}
                    className="group flex items-center gap-3 py-2.5"
                  >
                    <TickerAvatar symbol={t.asset.symbol} size="sm" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="font-display text-[13px] font-semibold text-fg">{t.asset.symbol}</span>
                        <RegimeTag regime={t.regime} short />
                      </div>
                      <p className="mt-0.5 truncate font-mono text-[10.5px] text-mute">{t.signalLine}</p>
                    </div>
                    <span className={cx("hidden font-mono text-[11.5px] font-semibold sm:block", toneClass(t.openReturn))}>
                      {typeof t.openReturn === "number" ? fmtSignedPct(t.openReturn, 1) : "—"}
                    </span>
                    <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-mute" />
                  </Link>
                ))}
              </div>
            </section>

            <section className="rounded-[24px] border border-line bg-panel p-4 sm:p-5">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-[18px] font-semibold tracking-tight text-fg">Thesis desk</h2>
                <Link href="/theses" className="text-[12px] font-medium text-mute transition hover:text-fg">
                  See all
                </Link>
              </div>
              <div className="mt-2.5 space-y-2">
                {(latest.length > 0 ? latest : theses).slice(0, 3).map(({ thesis, asset, item }) => (
                  <ThesisCard key={thesis.id} thesis={thesis} asset={asset} item={item} nowIso={nowIso} variant="compact" />
                ))}
              </div>
            </section>
          </div>
        </div>
      )}
    </main>
  );
}
