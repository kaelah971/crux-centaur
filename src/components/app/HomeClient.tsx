"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  ChevronDown,
  ChevronRight,
  Flame,
  Plus,
  Skull,
  Sparkles,
  Target,
  TrendingUp,
} from "lucide-react";
import { useAppState } from "@/lib/app-store";
import { buildChecklist } from "@/lib/checklist";
import { fmtCompact, fmtPct, isNum } from "@/lib/format";
import { rulesLabel, rulesSummary, useRules } from "@/lib/rules-store";
import { assetMarket, thesisHref, type MarketId } from "@/lib/thesis-view";
import { openNewThesis, openXConnect } from "@/lib/ui-store";
import type { PaperTicketLite } from "@/lib/types";
import { cx } from "@/components/ui";
import { CheckRow, MonoTag, RegimeTag, TickerAvatar, UnderlineTabs } from "./primitives";
import { ThesisCard } from "./ThesisCard";
import type { CategoryBar, FeedThesis, MarketStat, PulseBar, PulseData, TrapLite } from "@/lib/feed";

type HomeTab = "overview" | "recap";

function fmtRecapDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "Today";
  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(d);
}

function fmtRecapTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("en-US", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "UTC" }).format(d) + " UTC";
}

function PulseChart({ bars }: { bars: PulseBar[] }) {
  const maxAbs = Math.max(5, ...bars.map((b) => Math.abs(b.value ?? 0)));
  if (bars.length === 0) {
    return (
      <div className="mt-5 flex h-[190px] items-center justify-center rounded-[20px] border border-white/[0.06] bg-black/20 text-[12.5px] text-mute">
        No priced setups in the current snapshot. Charts appear when Centaur returns entry references.
      </div>
    );
  }
  return (
    <div className="mt-5">
      <div className="mb-2 flex items-center justify-between font-mono text-[9.5px] uppercase tracking-[0.1em] text-mute">
        <span>Open return since avg entry</span>
        <span>
          +{maxAbs.toFixed(1)}% / −{maxAbs.toFixed(1)}%
        </span>
      </div>
      <div className="relative h-[168px] rounded-[18px] border border-white/[0.05] bg-black/15 px-2">
        <div className="absolute inset-x-0 top-1/2 border-t border-dashed border-white/[0.09]" />
        <div className="absolute inset-x-2 top-0 flex h-1/2 items-end justify-between gap-1.5">
          {bars.map((b) => {
            const v = b.value ?? 0;
            if (v < 0) return <div key={b.symbol} className="flex-1" />;
            const h = Math.min(100, Math.max(4, (Math.abs(v) / maxAbs) * 86));
            return (
              <div key={b.symbol} className="flex h-full flex-1 flex-col items-center justify-end">
                <span className="mb-1 font-mono text-[8.5px] leading-none text-[#83deb7]">
                  {fmtPct(v, 1)}
                </span>
                <div
                  className="w-full max-w-[22px] rounded-t-[4px] bg-gradient-to-t from-[#6fd6a7]/25 to-[#6fd6a7]"
                  style={{ height: `${h}%` }}
                />
              </div>
            );
          })}
        </div>
        <div className="absolute inset-x-2 bottom-0 flex h-1/2 items-start justify-between gap-1.5">
          {bars.map((b) => {
            const v = b.value ?? 0;
            if (v >= 0) return <div key={b.symbol} className="flex-1" />;
            const h = Math.min(100, Math.max(4, (Math.abs(v) / maxAbs) * 82));
            return (
              <div key={b.symbol} className="flex h-full flex-1 flex-col items-center justify-start">
                <div
                  className="w-full max-w-[22px] rounded-b-[4px] bg-gradient-to-b from-[#ff9c96] to-[#ff9c96]/20"
                  style={{ height: `${h}%` }}
                />
                <span className="mt-1 font-mono text-[8.5px] leading-none text-[#ff9c96]">
                  {fmtPct(v, 1)}
                </span>
              </div>
            );
          })}
        </div>
      </div>
      <div className="mt-1.5 flex items-center justify-between gap-1.5 px-2">
        {bars.map((b) => (
          <span
            key={b.symbol}
            title={`${b.symbol}${b.traders != null ? ` · ${b.traders} traders` : ""}`}
            className="flex-1 truncate text-center font-mono text-[8.5px] font-medium text-mute"
          >
            {b.symbol}
          </span>
        ))}
      </div>
      <p className="mt-3 text-[10.5px] leading-relaxed text-mute">
        Real open return of the ten largest crowded setups in Centaur&apos;s live signal snapshot.
        Green = positions are in profit; coral = underwater. Not a price forecast.
      </p>
    </div>
  );
}

function ChecklistCard({
  items,
  doneCount,
  total,
  onCollapse,
  collapsed,
}: {
  items: ReturnType<typeof buildChecklist>["steps"];
  doneCount: number;
  total: number;
  onCollapse?: () => void;
  collapsed?: boolean;
}) {
  return (
    <section className="rounded-[24px] border border-line bg-panel px-4 py-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-[16px] font-semibold tracking-tight text-fg">Get started</h2>
          <p className="mt-0.5 text-[11.5px] text-mute">
            {doneCount} of {total} complete{doneCount < total ? " · unlocks a tuned feed" : " · you're set"}
          </p>
        </div>
        {onCollapse && (
          <button
            type="button"
            onClick={onCollapse}
            aria-label={collapsed ? "Expand get started" : "Collapse get started"}
            className="flex h-7 w-7 items-center justify-center rounded-full border border-line text-mute transition hover:text-fg"
          >
            <ChevronDown className={cx("h-3.5 w-3.5 transition", collapsed && "-rotate-90")} />
          </button>
        )}
      </div>
      <div className="mt-2.5 h-1 overflow-hidden rounded-full bg-line">
        <div
          className="h-full rounded-full bg-gradient-to-r from-[#f2c97d] to-[#f2ede3] transition-all"
          style={{ width: `${total > 0 ? (doneCount / total) * 100 : 0}%` }}
        />
      </div>
      {!collapsed && (
        <div className="mt-2 divide-y divide-line/70">
          {items.map((step) => (
            <CheckRow
              key={step.key}
              done={step.done}
              label={step.label}
              hint={step.hint}
              action={
                step.key === "connect-x" ? (
                  <button
                    type="button"
                    onClick={() => openXConnect("checklist")}
                    className="shrink-0 rounded-full border border-line bg-[#0e0e10] px-3 py-1.5 text-[11px] font-semibold text-fg transition hover:border-line2"
                  >
                    {step.cta}
                  </button>
                ) : step.key === "belief" ? (
                  <button
                    type="button"
                    onClick={() => openNewThesis()}
                    className="shrink-0 rounded-full border border-line bg-[#0e0e10] px-3 py-1.5 text-[11px] font-semibold text-fg transition hover:border-line2"
                  >
                    {step.cta}
                  </button>
                ) : (
                  <Link
                    href={step.href ?? "/terminal"}
                    className="shrink-0 rounded-full border border-line bg-[#0e0e10] px-3 py-1.5 text-[11px] font-semibold text-fg transition hover:border-line2"
                  >
                    {step.cta}
                  </Link>
                )
              }
            />
          ))}
        </div>
      )}
    </section>
  );
}

export function HomeClient({
  pulse,
  themes,
  theses,
  marketStats,
  topTraps,
  tickets,
  stats,
  nowIso,
  initialName,
}: {
  pulse: PulseData;
  themes: CategoryBar[];
  theses: FeedThesis[];
  marketStats: MarketStat[];
  topTraps: TrapLite[];
  tickets: PaperTicketLite[];
  stats: {
    trapsBlocked: number;
    ticketsArmed: number;
    overrides: number;
    killSwitchesFired: number;
    activeTickets: number;
  };
  nowIso: string;
  initialName: string;
}) {
  const app = useAppState();
  const rules = useRules();
  const profile = app.profile;
  const [tab, setTab] = useState<HomeTab>("overview");
  const [marketSel, setMarketSel] = useState<"auto" | "all" | "foryou" | MarketId>("auto");
  const [checklistCollapsed, setChecklistCollapsed] = useState(false);

  const displayName = app.hydrated ? profile.name || "Explorer" : initialName;
  const tuned = profile.mode === "tuned" && profile.markets.length > 0;
  const activeMarket = marketSel === "auto" ? (tuned ? "foryou" : "all") : marketSel;
  const availableMarkets = useMemo(
    () => marketStats.filter((m) => m.count > 0),
    [marketStats],
  );

  const filtered = useMemo(() => {
    if (activeMarket === "all") return theses;
    if (activeMarket === "foryou") {
      return theses.filter((t) => profile.markets.includes(assetMarket(t.asset)));
    }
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

  const checklist = buildChecklist({
    hasX: Boolean(profile.handle),
    createdCount: app.created.length,
    ticketsArmed: stats.ticketsArmed,
    activeTickets: stats.activeTickets,
    rulesStored: rules.stored,
  });

  const accent =
    pulse.trapCount / Math.max(1, pulse.total) >= 0.5
      ? "text-[#ff9c96]"
      : pulse.stealthCount + pulse.momentumCount >= pulse.trapCount
        ? "text-[#83deb7]"
        : "text-[#f2c97d]";
  const headlineParts = pulse.headline.split(pulse.headlineAccent);
  const totalThesisBackers = filtered.reduce((sum, t) => sum + t.thesis.backerCount, 0);
  const avgOpen = pulse.avgCrowdOpenReturn;

  return (
    <main className="mx-auto max-w-[1280px] px-4 pb-8 pt-4 sm:px-6 lg:px-8 lg:pt-7">
      {/* Greeting / page heading */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <MonoTag>Home · {fmtRecapDate(pulse.generatedAt)}</MonoTag>
          <h1 className="mt-2 font-display text-[28px] font-semibold leading-[1.08] tracking-[-0.025em] text-fg sm:text-[34px]">
            Hello, {displayName}.
          </h1>
          <p className="mt-1.5 max-w-xl text-[13px] leading-relaxed text-dim">
            Here&apos;s what the crowd, leaders and live theses are doing right now.
          </p>
        </div>
        <div className="hidden items-center gap-2 lg:flex">
          <Link
            href="/portfolio?tab=rules"
            className="inline-flex items-center gap-2 rounded-full border border-line bg-panel px-3.5 py-2 text-[12px] font-medium text-dim transition hover:border-line2 hover:text-fg"
          >
            <Target className="h-3.5 w-3.5 text-[#f2c97d]" />
            Rules · {rulesLabel(rules.presetId)}
            <ChevronRight className="h-3 w-3 text-mute" />
          </Link>
          <button
            type="button"
            onClick={() => openNewThesis()}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#f2ede3] px-4 py-2 text-[12.5px] font-semibold text-[#111112] transition hover:bg-white active:scale-[0.98]"
          >
            <Plus className="h-3.5 w-3.5" /> State a belief
          </button>
        </div>
      </div>

      {/* Universe chips */}
      <div className="no-scrollbar -mx-4 mt-5 flex items-center gap-2 overflow-x-auto px-4 pb-0.5 sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0">
        <span className="mr-1 hidden shrink-0 font-mono text-[9.5px] uppercase tracking-[0.14em] text-mute sm:inline">
          Universe
        </span>
        {tuned && (
          <button
            type="button"
            onClick={() => setMarketSel("foryou")}
            className={cx(
              "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-2 text-[12.5px] font-medium leading-none transition",
              activeMarket === "foryou"
                ? "border-[#e7bd78] bg-[#f2c97d] text-[#17130d]"
                : "border-line bg-panel text-dim hover:border-line2 hover:text-fg",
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
              ? "border-[#f2ede3] bg-[#f2ede3] text-[#111112]"
              : "border-line bg-panel text-dim hover:border-line2 hover:text-fg",
          )}
        >
          All markets
          <span className="font-mono text-[10px] opacity-60">{pulse.total}</span>
        </button>
        {availableMarkets.map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => setMarketSel(m.id)}
            className={cx(
              "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-2 text-[12.5px] font-medium leading-none transition",
              activeMarket === m.id
                ? "border-[#f2ede3] bg-[#f2ede3] text-[#111112]"
                : "border-line bg-panel text-dim hover:border-line2 hover:text-fg",
            )}
          >
            {m.label}
            <span className="font-mono text-[10px] opacity-60">{m.count}</span>
          </button>
        ))}
      </div>

      {/* Overview / Daily recap */}
      <UnderlineTabs<HomeTab>
        className="mt-5"
        items={[
          { key: "overview", label: "Overview" },
          { key: "recap", label: "Daily recap" },
        ]}
        value={tab}
        onChange={setTab}
      />

      {tab === "overview" ? (
        <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,340px)]">
          {/* -------------------------------- main column -------------------------------- */}
          <div className="min-w-0 space-y-4">
            {/* Pulse card */}
            <section className="relative overflow-hidden rounded-[28px] border border-line bg-[linear-gradient(150deg,#171614_0%,#121213_48%,#101011_100%)] p-4 sm:p-6">
              <span
                aria-hidden
                className="pointer-events-none absolute -right-16 -top-24 h-64 w-64 rounded-full bg-[#f2c97d]/[0.07] blur-3xl"
              />
              <div className="relative flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 font-mono text-[9.5px] uppercase tracking-[0.14em] text-mute">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#f2c97d]" />
                  Live · Centaur API v2
                </span>
                <span className="font-mono text-[9.5px] uppercase tracking-[0.1em] text-mute">
                  {fmtRecapDate(pulse.generatedAt)} · {fmtRecapTime(pulse.generatedAt)}
                </span>
              </div>

              <h2 className="relative mt-4 font-display text-[30px] font-semibold leading-[1.08] tracking-[-0.025em] text-fg sm:text-[36px]">
                {headlineParts[0]}
                <span className={accent}>{pulse.headlineAccent}</span>
                {headlineParts[1] ?? ""}
              </h2>
              <p className="relative mt-3 max-w-[560px] text-[13.5px] leading-relaxed text-dim">
                {pulse.summary}
              </p>

              <PulseChart bars={pulse.bars} />

              <div className="relative mt-4 flex flex-wrap items-center gap-2">
                <Link
                  href="/terminal"
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#f2ede3] px-4 py-2.5 text-[12.5px] font-semibold text-[#111112] transition hover:bg-white active:scale-[0.98]"
                >
                  Open the Terminal <ArrowRight className="h-3.5 w-3.5" />
                </Link>
                <Link
                  href="/theses"
                  className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white/[0.02] px-4 py-2.5 text-[12.5px] font-medium text-fg transition hover:border-line2"
                >
                  Explore live theses
                </Link>
                <span className="ml-auto hidden items-center gap-2 font-mono text-[10px] text-mute sm:flex">
                  {pulse.trapCount} traps · {pulse.stealthCount} stealth · {pulse.momentumCount} momentum ·{" "}
                  {pulse.neutralCount} neutral
                </span>
              </div>
            </section>

            {/* Checklist on mobile sits between the pulse and theses */}
            <div className="lg:hidden">
              <ChecklistCard
                items={checklist.steps}
                doneCount={checklist.doneCount}
                total={checklist.total}
                collapsed={checklistCollapsed}
                onCollapse={() => setChecklistCollapsed((v) => !v)}
              />
            </div>

            {/* Latest theses */}
            <section>
              <div className="flex items-end justify-between gap-3">
                <div>
                  <MonoTag>Latest theses</MonoTag>
                  <h2 className="mt-1.5 font-display text-[22px] font-semibold tracking-[-0.015em] text-fg">
                    What people believe right now
                  </h2>
                </div>
                <Link
                  href="/theses"
                  className="inline-flex shrink-0 items-center gap-1 pb-1 text-[12.5px] font-medium text-dim transition hover:text-fg"
                >
                  See all <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              {latest.length === 0 ? (
                <div className="mt-3 rounded-[24px] border border-dashed border-line2 bg-panel px-5 py-8 text-center">
                  <p className="font-display text-[16px] font-semibold text-fg">
                    No live theses in this universe yet
                  </p>
                  <p className="mx-auto mt-1.5 max-w-sm text-[12.5px] leading-relaxed text-mute">
                    Switch to all markets, or state a belief and we&apos;ll map it to live Centaur
                    theses.
                  </p>
                  <button
                    type="button"
                    onClick={() => setMarketSel("all")}
                    className="mt-4 rounded-full border border-line px-4 py-2 text-[12.5px] font-medium text-fg transition hover:border-line2"
                  >
                    Show all markets
                  </button>
                </div>
              ) : (
                <div className="mt-3 grid gap-3 xl:grid-cols-2">
                  {latest.map(({ thesis, asset, item }) => (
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

            {/* Paper book snapshot */}
            <section className="rounded-[24px] border border-line bg-panel p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <MonoTag>Paper book</MonoTag>
                  <h2 className="mt-1.5 font-display text-[18px] font-semibold tracking-tight text-fg">
                    Kill-switches watching live theses
                  </h2>
                </div>
                <Link
                  href="/portfolio?tab=paper"
                  className="inline-flex items-center gap-1 text-[12.5px] font-medium text-[#f2c97d] hover:underline"
                >
                  Open paper book <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
              <div className="mt-3 grid grid-cols-3 gap-2">
                {[
                  { label: "Armed", value: stats.activeTickets, tone: "text-[#83deb7]" },
                  { label: "Traps blocked", value: stats.trapsBlocked, tone: "text-[#ff9c96]" },
                  { label: "Fired", value: stats.killSwitchesFired, tone: "text-[#f2c97d]" },
                ].map((s) => (
                  <div key={s.label} className="rounded-[16px] border border-line bg-[#0e0e10] px-3 py-3">
                    <div className={cx("font-display text-[24px] font-semibold leading-none", s.tone)}>
                      {s.value}
                    </div>
                    <div className="mt-1.5 font-mono text-[9px] uppercase tracking-[0.1em] text-mute">
                      {s.label}
                    </div>
                  </div>
                ))}
              </div>
              {tickets.length > 0 ? (
                <div className="mt-3 space-y-2">
                  {tickets.slice(0, 2).map((t) => (
                    <Link
                      key={t.id}
                      href="/portfolio?tab=paper"
                      className="flex items-center gap-3 rounded-[16px] border border-line bg-[#0e0e10] px-3 py-2.5 transition hover:border-line2"
                    >
                      <TickerAvatar symbol={t.assetSymbol} size="xs" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[12.5px] font-medium text-fg">
                          {t.assetSymbol} · {t.thesisTitle}
                        </span>
                        <span className="mt-0.5 block truncate font-mono text-[9.5px] uppercase tracking-[0.06em] text-mute">
                          {t.status.replaceAll("_", " ")} · {t.direction}
                        </span>
                      </span>
                      <ChevronRight className="h-3.5 w-3.5 shrink-0 text-mute" />
                    </Link>
                  ))}
                </div>
              ) : (
                <p className="mt-3 text-[12px] leading-relaxed text-mute">
                  No paper tickets armed yet. Open the Terminal, pick a setup, and arm its wrong-if
                  kill-switch. Paper only — CRUX never places orders.
                </p>
              )}
            </section>
          </div>

          {/* -------------------------------- right rail -------------------------------- */}
          <aside className="min-w-0 space-y-4">
            <div className="hidden lg:block">
              <ChecklistCard
                items={checklist.steps}
                doneCount={checklist.doneCount}
                total={checklist.total}
                collapsed={checklistCollapsed}
                onCollapse={() => setChecklistCollapsed((v) => !v)}
              />
            </div>

            {/* Themes */}
            <section className="rounded-[24px] border border-line bg-panel p-4">
              <div className="flex items-baseline justify-between gap-2">
                <div>
                  <MonoTag>Themes</MonoTag>
                  <h2 className="mt-1 font-display text-[16px] font-semibold tracking-tight text-fg">
                    Live theses
                  </h2>
                </div>
                <span className="font-mono text-[10px] text-mute">
                  {themes.reduce((sum, t) => sum + t.count, 0)} live
                </span>
              </div>
              <div className="mt-3 space-y-3">
                {themes.map((t) => (
                  <Link
                    key={t.category}
                    href={`/theses?q=${encodeURIComponent(t.category)}`}
                    title={t.topTitle}
                    className="group block"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-[12.5px] font-medium text-fg transition group-hover:text-[#f2c97d]">
                        {t.category}
                      </span>
                      <span className="flex shrink-0 items-center gap-2">
                        <span className="font-mono text-[10.5px] text-mute">{t.count} theses</span>
                        <ChevronRight className="h-3 w-3 text-mute" />
                      </span>
                    </div>
                    <div className="mt-1.5 flex h-1.5 gap-0.5 overflow-hidden rounded-full bg-line/70">
                      <span
                        className="h-full rounded-l-full bg-[#6fd6a7]/80"
                        style={{ width: `${t.count > 0 ? (t.longs / t.count) * 100 : 0}%` }}
                      />
                      <span
                        className="h-full rounded-r-full bg-[#ff9c96]/80"
                        style={{ width: `${t.count > 0 ? (t.shorts / t.count) * 100 : 0}%` }}
                      />
                    </div>
                    <div className="mt-1 flex items-center justify-between font-mono text-[9px] uppercase tracking-[0.08em] text-mute">
                      <span>
                        {t.longs} long · {t.shorts} short
                      </span>
                      <span>{fmtCompact(t.totalBackers)} backers</span>
                    </div>
                  </Link>
                ))}
              </div>
              <p className="mt-3 border-t border-line pt-3 text-[10.5px] leading-relaxed text-mute">
                Live thesis distribution by Centaur category — no synthetic 24h returns. Theses in
                your universe: {filtered.length} ({fmtCompact(totalThesisBackers)} backers).
              </p>
            </section>

            {/* Rules */}
            <section className="rounded-[24px] border border-[#3c3222] bg-[linear-gradient(140deg,#1a160f_0%,#121213_75%)] p-4">
              <div className="flex items-center justify-between gap-2">
                <MonoTag className="text-[#c7a468]">Your permission layer</MonoTag>
                <span className="rounded-full border border-[#4a3c25] bg-[#211b12] px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.08em] text-[#f2c97d]">
                  {rulesLabel(rules.presetId)}
                </span>
              </div>
              <p className="mt-2.5 text-[12.5px] leading-relaxed text-dim">{rulesSummary(rules.policy)}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Link
                  href="/portfolio?tab=watchlist"
                  className="inline-flex items-center gap-1 rounded-full border border-line bg-black/20 px-3 py-1.5 text-[11.5px] font-medium text-fg transition hover:border-line2"
                >
                  Matched ideas <ArrowUpRight className="h-3 w-3" />
                </Link>
                <Link
                  href="/portfolio?tab=rules"
                  className="inline-flex items-center gap-1 rounded-full border border-line bg-black/20 px-3 py-1.5 text-[11.5px] font-medium text-fg transition hover:border-line2"
                >
                  Tune rules <ChevronRight className="h-3 w-3" />
                </Link>
              </div>
            </section>

            {/* Graveyard teaser */}
            <Link
              href="/portfolio?tab=ledger"
              className="flex items-center gap-3 rounded-[24px] border border-line bg-panel p-4 transition hover:border-line2"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-[#171012] text-[#ff9c96]">
                <Skull className="h-[18px] w-[18px]" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[13px] font-semibold text-fg">Thesis Graveyard</span>
                <span className="mt-0.5 block text-[11.5px] leading-snug text-mute">
                  Real theses Centaur ended recently — with citations
                </span>
              </span>
              <ChevronRight className="h-4 w-4 shrink-0 text-mute" />
            </Link>
          </aside>
        </div>
      ) : (
        /* -------------------------------- DAILY RECAP -------------------------------- */
        <div className="mt-4 space-y-4">
          <section className="relative overflow-hidden rounded-[28px] border border-line bg-[linear-gradient(150deg,#171614_0%,#121213_55%,#101011_100%)] p-5 sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <MonoTag className="text-[#c7a468]">Daily recap · generated from live Centaur reads</MonoTag>
              <span className="font-mono text-[9.5px] uppercase tracking-[0.1em] text-mute">
                {fmtRecapDate(pulse.generatedAt)} · {fmtRecapTime(pulse.generatedAt)}
              </span>
            </div>
            <h2 className="mt-3 max-w-3xl font-display text-[30px] font-semibold leading-[1.08] tracking-[-0.025em] text-fg sm:text-[38px]">
              {headlineParts[0]}
              <span className={accent}>{pulse.headlineAccent}</span>
              {headlineParts[1] ?? ""}
            </h2>
            <p className="mt-3 max-w-2xl text-[14px] leading-relaxed text-dim">{pulse.summary}</p>

            <div className="mt-6 grid gap-3 md:grid-cols-3">
              {[
                {
                  n: "01",
                  title: "The crowd",
                  body: `${pulse.crowdSetups} setups sit in Crowd Fade. Average open return on crowded books is ${
                    isNum(avgOpen) ? fmtPct(avgOpen, 1) : "not priced in this snapshot"
                  }.`,
                  icon: Flame,
                  tone: "text-[#ff9c96]",
                },
                {
                  n: "02",
                  title: "The leaders",
                  body:
                    pulse.smartRows > 0
                      ? `${pulse.smartRows} leader-vs-crowd reads are live; the crowd is long in ${pulse.smartCrowdLong} of them. Leaders leaning the other way are the ones CRUX flags as traps.`
                      : "No leader-vs-crowd gaps in this snapshot. CRUX will keep reading the tape.",
                  icon: TrendingUp,
                  tone: "text-[#83deb7]",
                },
                {
                  n: "03",
                  title: "The theses",
                  body: `${themes[0]?.count ?? 0} live theses sit in ${
                    themes[0]?.category ?? "themes"
                  } — the largest cluster today. ${
                    filtered.length
                  } theses are in your current universe.`,
                  icon: Target,
                  tone: "text-[#f2c97d]",
                },
              ].map((card) => {
                const Icon = card.icon;
                return (
                  <div key={card.n} className="rounded-[20px] border border-line bg-black/20 p-4">
                    <div className="flex items-center justify-between">
                      <span className={cx("flex h-8 w-8 items-center justify-center rounded-full border border-line bg-panel", card.tone)}>
                        <Icon className="h-4 w-4" />
                      </span>
                      <span className="font-mono text-[10px] text-mute">{card.n}</span>
                    </div>
                    <h3 className="mt-3 font-display text-[15px] font-semibold text-fg">{card.title}</h3>
                    <p className="mt-1.5 text-[12.5px] leading-relaxed text-dim">{card.body}</p>
                  </div>
                );
              })}
            </div>
          </section>

          <div className="grid gap-4 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
            {/* Traps list */}
            <section className="rounded-[26px] border border-line bg-panel p-4 sm:p-5">
              <div className="flex items-end justify-between gap-3">
                <div>
                  <MonoTag>Crowded side to avoid</MonoTag>
                  <h2 className="mt-1.5 font-display text-[21px] font-semibold tracking-tight text-fg">
                    Traps on the tape
                  </h2>
                </div>
                <Link href="/terminal" className="pb-1 text-[12.5px] font-medium text-dim transition hover:text-fg">
                  Open Terminal
                </Link>
              </div>
              {topTraps.length === 0 ? (
                <p className="mt-4 text-[13px] text-mute">No exit-liquidity traps in the live snapshot.</p>
              ) : (
                <div className="mt-3 divide-y divide-line">
                  {topTraps.map((t) => (
                    <Link
                      key={t.asset.id}
                      href={t.thesisId ? thesisHref(t.asset.id, t.thesisId) : `/terminal?asset=${t.asset.id}`}
                      className="group flex items-center gap-3 py-3 first:pt-1 last:pb-0"
                    >
                      <TickerAvatar symbol={t.asset.symbol} size="sm" />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-display text-[13.5px] font-semibold text-fg">
                            {t.asset.symbol}
                          </span>
                          <span className="truncate font-mono text-[10px] text-mute">{t.asset.name}</span>
                          <RegimeTag regime={t.regime} short />
                        </div>
                        <p className="mt-1 truncate text-[12px] text-dim">{t.signalLine}</p>
                      </div>
                      <div className="hidden shrink-0 text-right sm:block">
                        <div
                          className={cx(
                            "font-mono text-[12px] font-semibold",
                            (t.openReturn ?? 0) >= 0 ? "text-[#83deb7]" : "text-[#ff9c96]",
                          )}
                        >
                          {isNum(t.openReturn) ? fmtPct(t.openReturn, 1) : "—"}
                        </div>
                        <div className="font-mono text-[9px] uppercase tracking-[0.08em] text-mute">
                          open return
                        </div>
                      </div>
                      <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-mute transition group-hover:text-fg" />
                    </Link>
                  ))}
                </div>
              )}
            </section>

            {/* Thesis desk */}
            <section className="rounded-[26px] border border-line bg-panel p-4 sm:p-5">
              <div className="flex items-end justify-between gap-3">
                <div>
                  <MonoTag>Structured theses</MonoTag>
                  <h2 className="mt-1.5 font-display text-[21px] font-semibold tracking-tight text-fg">
                    On the thesis desk
                  </h2>
                </div>
                <Link href="/theses" className="pb-1 text-[12.5px] font-medium text-dim transition hover:text-fg">
                  See all
                </Link>
              </div>
              <div className="mt-3 space-y-2.5">
                {(latest.length > 0 ? latest : theses).slice(0, 3).map(({ thesis, asset, item }) => (
                  <ThesisCard
                    key={thesis.id}
                    thesis={thesis}
                    asset={asset}
                    item={item}
                    nowIso={nowIso}
                    variant="compact"
                  />
                ))}
              </div>
            </section>
          </div>
        </div>
      )}
    </main>
  );
}
