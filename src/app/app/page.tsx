import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  ChevronRight,
  Compass,
  Flame,
  Radar,
  Search,
  Skull,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import {
  REGIMES,
  RegimePill,
  SideBadge,
  StatusPill,
  TickerTile,
  cx,
} from "@/components/ui";
import { buildRadarData } from "@/lib/hydrate";
import { computeLedgerStats, sortTicketsNewestFirst } from "@/lib/ledger";
import { readState } from "@/lib/store";
import type { MarketRegime, RadarData, RadarItem, StoreState } from "@/lib/types";
import { fmtPct, signed } from "@/lib/format";

export const dynamic = "force-dynamic";

const EMPTY_STATE: StoreState = { version: 1, tickets: [], ledger: [], webhookEvents: [] };

function shortMetric(item: RadarItem): string {
  const { crowdFade: cf, smartMoney: sm, earlyOpportunity: eo, specialistIdea: si, trending: tr } =
    item.signals;
  if (cf) return `net ${signed(cf.net, 0)} · ${cf.traderCount} traders`;
  if (sm) return `gap ${sm.gap.toFixed(2)} pts · leaders ${sm.smart.direction}`;
  if (eo) return `${fmtPct(eo.movementPercent, 1)} move · ${eo.traderCount} traders`;
  if (si) return `${si.specialists.length} specialists · ${si.direction}`;
  if (tr) return `Δ ${signed(tr.delta, 0)} · ${tr.countBefore}→${tr.traderCount} traders`;
  return "Neutral";
}

const REGIME_TILES: {
  key: string;
  regime: MarketRegime;
  label: string;
  sub: string;
  tint: string;
  icon: typeof Flame;
}[] = [
  {
    key: "trap",
    regime: "EXIT_LIQUIDITY_TRAP",
    label: "Traps",
    sub: "Crowded sides to avoid",
    tint: "bg-[#ef4468]/[0.1] text-[#dc2f55]",
    icon: Flame,
  },
  {
    key: "stealth",
    regime: "STEALTH_ALPHA",
    label: "Stealth Alpha",
    sub: "Early, lightly held",
    tint: "bg-[#0fa875]/[0.11] text-[#0a9468]",
    icon: Sparkles,
  },
  {
    key: "momentum",
    regime: "CROWDED_MOMENTUM",
    label: "Momentum",
    sub: "Positioning building",
    tint: "bg-[#dd8b05]/[0.13] text-[#bd7704]",
    icon: TrendingUp,
  },
  {
    key: "neutral",
    regime: "NEUTRAL_DISCOVERY",
    label: "Neutral",
    sub: "Theses with no crowd flag",
    tint: "bg-[#5b48f5]/[0.09] text-[#4f3ef0]",
    icon: Compass,
  },
];

export default async function AppHomePage() {
  const [radarResult, stateResult] = await Promise.allSettled([buildRadarData(), readState()]);
  const radar: RadarData | null = radarResult.status === "fulfilled" ? radarResult.value : null;
  const radarError = radarResult.status === "rejected" ? "Live radar is temporarily unavailable." : null;
  const state: StoreState = stateResult.status === "fulfilled" ? stateResult.value : EMPTY_STATE;
  const stats = computeLedgerStats(state);
  const tickets = sortTicketsNewestFirst(state.tickets);
  const items = radar?.items ?? [];

  const counts: Record<MarketRegime, number> = {
    EXIT_LIQUIDITY_TRAP: 0,
    STEALTH_ALPHA: 0,
    CROWDED_MOMENTUM: 0,
    NEUTRAL_DISCOVERY: 0,
  };
  for (const item of items) counts[item.regime.regime] += 1;

  const featured: RadarItem | null = items[0] ?? null;
  const featuredHref = featured
    ? `/radar?asset=${featured.asset.id}${featured.topThesis ? `&thesis=${featured.topThesis.id}` : ""}`
    : "/radar";

  const byRegime = (r: MarketRegime) => items.filter((i) => i.regime.regime === r);
  const picks: RadarItem[] = [];
  const pushUnique = (list: RadarItem[]) => {
    for (const item of list) {
      if (picks.length >= 6) break;
      if (!picks.some((p) => p.asset.id === item.asset.id)) picks.push(item);
    }
  };
  pushUnique(byRegime("EXIT_LIQUIDITY_TRAP").slice(0, 3));
  pushUnique(byRegime("STEALTH_ALPHA").slice(0, 2));
  pushUnique(byRegime("CROWDED_MOMENTUM").slice(0, 1));
  pushUnique(byRegime("NEUTRAL_DISCOVERY").filter((i) => i.topThesis).slice(0, 2));
  if (picks.length < 6) pushUnique(items);

  return (
    <AppShell active="home" stats={stats}>
      <main className="mx-auto max-w-[1180px] px-4 pb-10 pt-4 sm:px-6 lg:px-8 lg:pt-8">
        {/* Greeting */}
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[13px] text-mute">Welcome back</p>
            <h1 className="mt-0.5 font-display text-[28px] font-bold tracking-tight text-fg sm:text-[32px]">
              Find your next signal.
            </h1>
          </div>
          <Link
            href="/radar"
            aria-label="Open Radar & Gate"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#5b48f5] text-white shadow-hero transition active:scale-95"
          >
            <Radar className="h-5 w-5" />
          </Link>
        </div>

        {/* Search pill → radar */}
        <Link
          href="/radar"
          className="mt-4 flex h-12 items-center gap-2.5 rounded-full bg-white px-4 text-[14px] text-mute shadow-soft transition hover:text-[#5e5b71]"
        >
          <Search className="h-[18px] w-[18px] shrink-0" />
          <span className="truncate">Search signals, tickers, theses</span>
          <span className="ml-auto hidden rounded-full bg-[#f5f3fb] px-2.5 py-1 text-[11px] font-medium text-[#6f6c84] sm:inline">
            {items.length} live
          </span>
        </Link>

        {radarError && (
          <div className="mt-4 flex items-start gap-2 rounded-[20px] bg-[#dd8b05]/[0.1] px-3.5 py-3 text-[12.5px] text-[#9a6603]">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{radarError} Open the Radar to retry.</span>
          </div>
        )}

        {/* Hero featured signal + stat tiles */}
        <div className="mt-4 grid gap-3 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
          {featured ? (
            <Link
              href={featuredHref}
              className="relative flex flex-col justify-between overflow-hidden rounded-[28px] bg-gradient-to-br from-[#6d5bff] via-[#5b48f5] to-[#4636d8] p-5 text-white shadow-hero transition active:scale-[0.995] sm:p-6"
            >
              <span
                aria-hidden
                className="pointer-events-none absolute -right-12 -top-16 h-48 w-48 rounded-full bg-white/10"
              />
              <span
                aria-hidden
                className="pointer-events-none absolute -bottom-20 right-10 h-44 w-44 rounded-full bg-white/[0.07]"
              />
              <span
                aria-hidden
                className="pointer-events-none absolute -left-8 bottom-[-30px] h-28 w-28 rounded-full bg-white/[0.05]"
              />
              <div className="relative flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 text-[11.5px] font-semibold">
                  <Flame className="h-3.5 w-3.5" /> Top signal right now
                </span>
                <span className="rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-semibold">
                  {REGIMES[featured.regime.regime].label}
                </span>
              </div>
              <div className="relative mt-6 flex items-end justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                    <span className="font-display text-[38px] font-bold leading-none tracking-tight">
                      {featured.asset.symbol}
                    </span>
                    <span className="text-[14px] text-white/75">{featured.asset.name}</span>
                  </div>
                  <p className="mt-2.5 max-w-md text-[13.5px] leading-relaxed text-white/85">
                    {featured.regime.headline}
                  </p>
                </div>
                <span className="hidden h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white text-[#4f3ef0] shadow sm:flex">
                  <ArrowRight className="h-5 w-5" />
                </span>
              </div>
              <div className="relative mt-5 flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2.5 text-[13px] font-semibold text-[#1a1633] shadow-sm">
                  Inspect the gate <ArrowRight className="h-3.5 w-3.5" />
                </span>
                {featured.topThesis && (
                  <span className="rounded-full bg-white/15 px-3 py-2 text-[12px] font-medium text-white/90">
                    {featured.thesisCount} thesis{featured.thesisCount === 1 ? "" : "es"} · top{" "}
                    {featured.topThesis.side.toUpperCase()}
                  </span>
                )}
                {featured.topThesis?.hasDebate && (
                  <span className="rounded-full bg-white/15 px-3 py-2 text-[12px] font-medium text-white/90">
                    debate
                  </span>
                )}
              </div>
            </Link>
          ) : (
            <div className="flex flex-col justify-center rounded-[28px] bg-white p-6 shadow-soft">
              <p className="text-[14px] font-semibold text-fg">No live signals loaded yet</p>
              <p className="mt-1 text-[13px] leading-relaxed text-[#5e5b71]">
                Open the Radar to fetch fresh Centaur data.
              </p>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            {REGIME_TILES.map((t) => {
              const Icon = t.icon;
              return (
                <Link
                  key={t.key}
                  href={`/radar?filter=${t.key}`}
                  className="flex flex-col justify-between rounded-[24px] bg-white p-4 shadow-soft transition hover:bg-[#fdfdff] active:scale-[0.98]"
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={cx(
                        "flex h-9 w-9 items-center justify-center rounded-full",
                        t.tint,
                      )}
                    >
                      <Icon className="h-[18px] w-[18px]" />
                    </span>
                    <ChevronRight className="h-4 w-4 text-[#c9c6d8]" />
                  </div>
                  <div className="mt-3">
                    <div className="font-display text-[28px] font-bold leading-none tracking-tight text-fg">
                      {counts[t.regime]}
                    </div>
                    <div className="mt-2 text-[13px] font-semibold text-fg">{t.label}</div>
                    <div className="mt-0.5 text-[11px] leading-snug text-mute">{t.sub}</div>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>

        {/* Top signals carousel */}
        {picks.length > 0 && (
          <section className="mt-7">
            <div className="flex items-baseline justify-between gap-2 px-0.5">
              <h2 className="font-display text-[21px] font-semibold tracking-tight text-fg">
                Top signals
              </h2>
              <Link href="/radar" className="text-[13px] font-medium text-[#4f3ef0] hover:underline">
                See all
              </Link>
            </div>
            <div className="no-scrollbar -mx-4 mt-3 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 sm:-mx-6 sm:px-6 lg:mx-0 lg:grid lg:grid-cols-3 lg:overflow-visible lg:px-0">
              {picks.map((item) => {
                const href = `/radar?asset=${item.asset.id}${
                  item.topThesis ? `&thesis=${item.topThesis.id}` : ""
                }`;
                return (
                  <Link
                    key={item.asset.id}
                    href={href}
                    className="flex w-[236px] shrink-0 snap-start flex-col rounded-[24px] bg-white p-4 shadow-soft transition hover:bg-[#fdfdff] active:scale-[0.98] lg:w-auto"
                  >
                    <div className="flex items-start gap-3">
                      <TickerTile symbol={item.asset.symbol} size="md" />
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-display text-[15px] font-bold tracking-tight text-fg">
                          {item.asset.symbol}
                        </div>
                        <div className="truncate text-[11.5px] text-mute">{item.asset.name}</div>
                      </div>
                      <RegimePill regime={item.regime.regime} short />
                    </div>
                    <p className="mt-3 line-clamp-2 min-h-[36px] text-[13px] leading-snug text-[#5e5b71]">
                      {item.regime.headline}
                    </p>
                    <div className="mt-3 flex items-center justify-between gap-2 pt-0.5">
                      <span className="truncate text-[11.5px] text-mute">
                        {shortMetric(item)}
                      </span>
                      <span className="inline-flex shrink-0 items-center gap-0.5 text-[12.5px] font-semibold text-[#4f3ef0]">
                        Inspect <ChevronRight className="h-3.5 w-3.5" />
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        )}

        {/* Watchbook preview */}
        <section className="mt-6">
          <div className="flex items-baseline justify-between gap-2 px-0.5">
            <h2 className="font-display text-[21px] font-semibold tracking-tight text-fg">
              Watchbook
            </h2>
            <Link
              href="/watchbook"
              className="text-[13px] font-medium text-[#4f3ef0] hover:underline"
            >
              Open watchbook
            </Link>
          </div>
          {tickets.length > 0 ? (
            <div className="mt-3 grid gap-3 md:grid-cols-2">
              {tickets.slice(0, 2).map((t) => (
                <Link
                  key={t.id}
                  href="/watchbook"
                  className="rounded-[24px] bg-white p-4 shadow-soft transition hover:bg-[#fdfdff] active:scale-[0.99]"
                >
                  <div className="flex items-center gap-3">
                    <TickerTile symbol={t.assetSymbol} size="md" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-display text-[15px] font-bold tracking-tight text-fg">
                          {t.assetSymbol}
                        </span>
                        <SideBadge side={t.direction} />
                      </div>
                      <div className="mt-0.5 truncate text-[12px] text-mute">{t.assetName}</div>
                    </div>
                    <StatusPill status={t.status} />
                  </div>
                  <p className="mt-3 line-clamp-2 text-[13px] leading-snug text-fg/90">
                    {t.thesisTitle}
                  </p>
                  <div className="mt-3 flex items-center justify-between gap-2 text-[12px] text-mute">
                    <span>
                      <b className="font-semibold text-fg">
                        {t.currentBackerCount}/{t.initialBackerCount}
                      </b>{" "}
                      backers ·{" "}
                      <b className="font-semibold text-fg">
                        {t.currentHoldingCount}/{t.initialHoldingCount}
                      </b>{" "}
                      holding
                    </span>
                    <ChevronRight className="h-4 w-4 shrink-0 text-[#c9c6d8]" />
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <Link
              href="/radar"
              className="mt-3 flex items-center gap-3 rounded-[24px] bg-white p-4 shadow-soft"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#5b48f5]/[0.09] text-[#4f3ef0]">
                <Radar className="h-[18px] w-[18px]" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[13.5px] font-semibold text-fg">
                  No tickets armed yet
                </span>
                <span className="mt-0.5 block text-[12px] text-mute">
                  Run a setup through the gate to watch its wrong-if.
                </span>
              </span>
              <ChevronRight className="h-4 w-4 text-[#c9c6d8]" />
            </Link>
          )}
        </section>

        {/* Graveyard teaser */}
        <Link
          href="/ledger"
          className="mt-6 flex items-center gap-3 rounded-[24px] bg-white p-4 shadow-soft transition hover:bg-[#fdfdff] active:scale-[0.99]"
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#ef4468]/[0.1] text-[#dc2f55]">
            <Skull className="h-[18px] w-[18px]" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[13.5px] font-semibold text-fg">Thesis Graveyard</span>
            <span className="mt-0.5 block text-[12px] text-mute">
              Real theses Centaur ended recently — with citations
            </span>
          </span>
          <ChevronRight className="h-4 w-4 shrink-0 text-[#c9c6d8]" />
        </Link>
      </main>
    </AppShell>
  );
}
