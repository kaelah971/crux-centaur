import Link from "next/link";
import {
  ArrowRight,
  BookLock,
  Gavel,
  Radar,
  ShieldCheck,
  Skull,
  Swords,
  Target,
  Webhook,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { RegimeBadge, SidePill, MonoLabel, cx } from "@/components/ui";
import { buildRadarData } from "@/lib/hydrate";
import { computeLedgerStats } from "@/lib/ledger";
import { readState } from "@/lib/store";
import type { RadarData } from "@/lib/types";

export const dynamic = "force-dynamic";

const FEATURES = [
  {
    icon: Radar,
    title: "Divergence Radar",
    body: "Live Crowd Fade, Smart Money vs Crowd, Early Opportunities, Specialist Ideas and Trending — classified into Traps, Stealth Alpha, Momentum and Neutral.",
    tone: "text-brand bg-brand/[0.09] border-brand/25",
  },
  {
    icon: Gavel,
    title: "Pre-trade policy gate",
    body: "Every thesis is checked against your guardrails with real denominators: sample floors, 30D win rate, entry drift, trap side, wrong-if and thesis liveness. APPROVED or BLOCKED — with reasons.",
    tone: "text-alpha bg-alpha/[0.09] border-alpha/25",
  },
  {
    icon: Swords,
    title: "Bull vs bear debate",
    body: "Centaur's theses carry a live crux and a counter-thesis. CRUX shows both sides, who backs each, and who actually holds a position.",
    tone: "text-info bg-info/[0.09] border-info/25",
  },
  {
    icon: Target,
    title: "Kill-switch watchbook",
    body: "Arm a thesis with its wrong-if trigger. Sync live re-reads Centaur; when the thesis ends or backers exit past your limit, the kill-switch fires.",
    tone: "text-trap bg-trap/[0.09] border-trap/25",
  },
  {
    icon: BookLock,
    title: "Proof ledger",
    body: "Every refusal, approval, override and fired kill-switch is stored with its evidence snapshot, rule breakdown, source links and Centaur request IDs.",
    tone: "text-warn bg-warn/[0.09] border-warn/25",
  },
  {
    icon: Webhook,
    title: "Signed webhooks",
    body: "A live Centaur v2 endpoint (thesis.ended + positioning updates) verifies signatures on the raw body and auto-fires matching tickets.",
    tone: "text-alpha bg-alpha/[0.09] border-alpha/25",
  },
];

const STEPS = [
  {
    step: "1",
    title: "Scan the Radar",
    body: "See which assets are crowded, which are diverging, and which are quietly setting up — before you touch X.",
  },
  {
    step: "2",
    title: "Pass the gate",
    body: "Read the thesis, must-be-true and wrong-if. Adjust your guardrails and watch the verdict flip with live numbers.",
  },
  {
    step: "3",
    title: "Arm the kill-switch",
    body: "Lock a paper ticket with the invalidation rule and backer snapshot. CRUX watches it and fires when the reason breaks.",
  },
];

export default async function LandingPage() {
  const [radarResult, stateResult] = await Promise.allSettled([buildRadarData(), readState()]);
  const stats = computeLedgerStats(
    stateResult.status === "fulfilled" ? stateResult.value : { tickets: [], ledger: [] },
  );
  const radar: RadarData | null = radarResult.status === "fulfilled" ? radarResult.value : null;

  const counts = { trap: 0, stealth: 0, momentum: 0, neutral: 0 };
  if (radar) {
    for (const item of radar.items) {
      if (item.regime.regime === "EXIT_LIQUIDITY_TRAP") counts.trap += 1;
      else if (item.regime.regime === "STEALTH_ALPHA") counts.stealth += 1;
      else if (item.regime.regime === "CROWDED_MOMENTUM") counts.momentum += 1;
      else counts.neutral += 1;
    }
  }

  const previewTraps = radar?.items.filter((i) => i.regime.regime === "EXIT_LIQUIDITY_TRAP").slice(0, 3) ?? [];
  const previewStealth = radar?.items.filter((i) => i.regime.regime === "STEALTH_ALPHA").slice(0, 2) ?? [];
  const previewApproved = radar?.items.find(
    (i) => i.regime.regime === "NEUTRAL_DISCOVERY" && i.topThesis,
  );

  return (
    <AppShell active="home" stats={stats}>
      <main className="mx-auto max-w-6xl px-4 pb-16 lg:px-8">
        {/* ---------------- Hero ---------------- */}
        <section className="relative overflow-hidden pt-10 text-center sm:pt-16">
          <div
            aria-hidden
            className="pointer-events-none absolute left-1/2 top-0 -z-10 h-[420px] w-[820px] -translate-x-1/2 rounded-full bg-brand/[0.09] blur-[120px]"
          />
          <div className="mx-auto inline-flex items-center gap-2 rounded-full border border-line2 bg-white/[0.04] px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-dim">
            <span className="h-1.5 w-1.5 rounded-full bg-alpha" />
            Built live on Centaur API v2
          </div>
          <h1 className="mx-auto mt-5 max-w-3xl font-display text-[38px] font-bold leading-[1.05] tracking-tight text-fg sm:text-6xl">
            Don’t just copy the call.
            <span className="block text-brand">Know what kills it.</span>
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-[15px] leading-relaxed text-dim sm:text-[17px]">
            CRUX is a permission layer for social trades. Before you copy an X or Telegram call, it
            checks crowd positioning, leader divergence, backer holdings and the thesis’ own
            wrong-if — then arms a kill-switch that fires when the reason breaks.
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/app"
              className="inline-flex items-center gap-2 rounded-full bg-brand px-6 py-3.5 text-[15px] font-semibold text-[#0a0d12] shadow-[0_8px_30px_-8px_rgba(212,255,95,0.55)] transition hover:bg-[#e2ff90]"
            >
              <Radar className="h-4.5 w-4.5" /> Open Radar &amp; Gate
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/ledger"
              className="inline-flex items-center gap-2 rounded-full border border-line2 bg-white/[0.04] px-6 py-3.5 text-[15px] font-medium text-fg transition hover:bg-white/[0.08]"
            >
              <BookLock className="h-4.5 w-4.5 text-brand" /> See the Proof Ledger
            </Link>
          </div>

          {/* Live strip */}
          {radar ? (
            <div className="mx-auto mt-8 grid max-w-3xl grid-cols-2 gap-2.5 sm:grid-cols-4">
              <LiveStat label="Flagged assets" value={String(radar.items.length)} tone="text-fg" />
              <LiveStat label="Exit-liquidity traps" value={String(counts.trap)} tone="text-[#ff8296]" />
              <LiveStat label="Stealth alpha" value={String(counts.stealth)} tone="text-alpha" />
              <LiveStat label="Live theses" value={String(radar.theses.length)} tone="text-brand" />
            </div>
          ) : (
            <p className="mx-auto mt-8 max-w-xl rounded-2xl border border-warn/30 bg-warn/[0.06] px-4 py-3 text-[12.5px] text-warn">
              Live preview is briefly unavailable — the app shows the exact Centaur error instead of
              fake data. Try opening the Radar.
            </p>
          )}
        </section>

        {/* ---------------- Live preview cards ---------------- */}
        {radar && (
          <section className="mt-12">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <MonoLabel>Live right now</MonoLabel>
                <h2 className="mt-1.5 font-display text-2xl font-semibold tracking-tight text-fg">
                  Traps &amp; quiet setups, this minute
                </h2>
              </div>
              <Link href="/app" className="text-[13px] font-medium text-brand hover:underline">
                Open the full radar →
              </Link>
            </div>
            <div className="mt-4 grid gap-3 md:grid-cols-2">
              {previewTraps.map((item) => (
                <PreviewCard key={item.asset.id} item={item} kind="trap" />
              ))}
              {previewStealth.map((item) => (
                <PreviewCard key={item.asset.id} item={item} kind="stealth" />
              ))}
              {previewApproved && <PreviewCard item={previewApproved} kind="approved" />}
            </div>
          </section>
        )}

        {/* ---------------- How it works ---------------- */}
        <section className="mt-16">
          <div className="text-center">
            <MonoLabel>How it works</MonoLabel>
            <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight text-fg">
              Scan. Gate. Arm.
            </h2>
          </div>
          <div className="mt-6 grid gap-3 md:grid-cols-3">
            {STEPS.map((s) => (
              <div
                key={s.step}
                className="rounded-[24px] border border-line bg-panel/70 p-5 backdrop-blur-sm"
              >
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand font-mono text-[14px] font-bold text-[#0a0d12]">
                  {s.step}
                </span>
                <h3 className="mt-3.5 font-display text-[17px] font-semibold text-fg">{s.title}</h3>
                <p className="mt-1.5 text-[13.5px] leading-relaxed text-dim">{s.body}</p>
              </div>
            ))}
          </div>
        </section>

        {/* ---------------- Features ---------------- */}
        <section className="mt-16">
          <div className="text-center">
            <MonoLabel>Everything is driven by Centaur data</MonoLabel>
            <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight text-fg">
              Signals propose. Permissions govern.
            </h2>
            <p className="mx-auto mt-3 max-w-2xl text-[14px] leading-relaxed text-dim">
              Crowd Fade, Smart Money vs Crowd, Early Opportunities, Specialist Ideas, Trending,
              structured theses with debates and live backers, verified 30D track records — fused
              into one deterministic gate.
            </p>
          </div>
          <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f) => {
              const Icon = f.icon;
              return (
                <div
                  key={f.title}
                  className="rounded-[24px] border border-line bg-panel/70 p-5 backdrop-blur-sm"
                >
                  <span
                    className={cx(
                      "inline-flex h-10 w-10 items-center justify-center rounded-2xl border",
                      f.tone,
                    )}
                  >
                    <Icon className="h-5 w-5" />
                  </span>
                  <h3 className="mt-3.5 font-display text-[16px] font-semibold text-fg">{f.title}</h3>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-dim">{f.body}</p>
                </div>
              );
            })}
          </div>
        </section>

        {/* ---------------- Graveyard teaser + CTA ---------------- */}
        <section className="mt-14 overflow-hidden rounded-[28px] border border-line bg-panel/70 backdrop-blur-sm">
          <div className="grid gap-6 p-6 sm:p-8 md:grid-cols-[1fr_auto] md:items-center">
            <div>
              <div className="flex items-center gap-2">
                <Skull className="h-4 w-4 text-[#ff93a2]" />
                <MonoLabel className="text-[#ff93a2]">Thesis Graveyard</MonoLabel>
              </div>
              <h2 className="mt-2 font-display text-2xl font-semibold tracking-tight text-fg">
                Real theses die every day. CRUX exists to catch the moment.
              </h2>
              <p className="mt-2 max-w-xl text-[13.5px] leading-relaxed text-dim">
                Invalidated, played out, expired — with Centaur’s citations attached. Arm a
                kill-switch before you’re the last one holding a broken argument.
              </p>
            </div>
            <Link
              href="/ledger"
              className="inline-flex items-center justify-center gap-2 rounded-full bg-brand px-6 py-3.5 text-[15px] font-semibold text-[#0a0d12] transition hover:bg-[#e2ff90]"
            >
              <ShieldCheck className="h-4.5 w-4.5" /> View the graveyard
            </Link>
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-line/70 px-6 py-4 font-mono text-[10px] uppercase tracking-[0.14em] text-mute sm:px-8">
            <span>
              Traps blocked <b className="text-[#ff93a2]">{stats.trapsBlocked}</b>
            </span>
            <span>
              Tickets armed <b className="text-alpha">{stats.activeTickets}</b>
            </span>
            <span>
              Kill-switches fired <b className="text-trap">{stats.killSwitchesFired}</b>
            </span>
            <span className="ml-auto normal-case tracking-normal">
              Paper tickets only — no orders, no custody.
            </span>
          </div>
        </section>
      </main>
    </AppShell>
  );
}

function LiveStat({ label, value, tone }: { label: string; value: string; tone: string }) {
  return (
    <div className="rounded-[20px] border border-line bg-panel/70 px-4 py-3.5 backdrop-blur-sm">
      <div className={cx("font-display text-[24px] font-bold leading-none", tone)}>{value}</div>
      <div className="mt-1.5 font-mono text-[9.5px] uppercase tracking-[0.16em] text-mute">
        {label}
      </div>
    </div>
  );
}

function PreviewCard({
  item,
  kind,
}: {
  item: RadarData["items"][number];
  kind: "trap" | "stealth" | "approved";
}) {
  const href = `/app?asset=${item.asset.id}${item.topThesis ? `&thesis=${item.topThesis.id}` : ""}`;
  const accent =
    kind === "trap"
      ? "bg-trap"
      : kind === "stealth"
        ? "bg-alpha"
        : "bg-brand";
  const tag =
    kind === "trap" ? "Trap today" : kind === "stealth" ? "Stealth alpha" : "Gate-ready";
  return (
    <Link
      href={href}
      className="group rounded-[24px] border border-line bg-panel/70 p-4 backdrop-blur-sm transition hover:border-line2 hover:bg-panel2/70"
    >
      <div className="flex items-start gap-3">
        <span className={cx("mt-0.5 h-11 w-1.5 shrink-0 rounded-full", accent)} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="font-mono text-[15px] font-bold tracking-wide text-fg">
              {item.asset.symbol}
            </span>
            <span className="max-w-[180px] truncate text-[12px] text-mute">{item.asset.name}</span>
            <RegimeBadge regime={item.regime.regime} short className="ml-auto" />
          </div>
          <p className="mt-1.5 line-clamp-2 text-[13px] leading-snug text-dim">
            {item.regime.headline}
          </p>
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            <span className="rounded-full border border-line bg-ink/50 px-2 py-0.5 font-mono text-[9.5px] uppercase tracking-wider text-mute">
              {tag}
            </span>
            {item.topThesis && (
              <>
                <SidePill side={item.topThesis.side} />
                <span className="rounded-full border border-brand/25 bg-brand/[0.07] px-2 py-0.5 font-mono text-[9.5px] text-brand">
                  {item.thesisCount} thesis{item.thesisCount === 1 ? "" : "es"}
                  {item.topThesis.hasDebate ? " · debate" : ""}
                </span>
              </>
            )}
            <span className="ml-auto inline-flex items-center gap-1 text-[12px] font-medium text-brand">
              Inspect <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" />
            </span>
          </div>
        </div>
      </div>
    </Link>
  );
}
