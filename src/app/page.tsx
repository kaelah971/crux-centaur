import Link from "next/link";
import Image from "next/image";
import {
  Archive,
  ArrowRight,
  ArrowUpRight,
  Bookmark,
  BookOpen,
  CandlestickChart,
  Check,
  GitBranch,
  Search,
  ShieldCheck,
  Sparkles,
  Target,
  Users,
} from "lucide-react";
import { LogoMark, cx } from "@/components/ui";

export const dynamic = "force-static";

const STEPS = [
  {
    n: "01",
    title: "Say what you believe",
    body: "Write one sentence in plain English. CRUX maps it to live, structured Centaur theses and shows who already backs them.",
    icon: Sparkles,
  },
  {
    n: "02",
    title: "Read the whole thesis",
    body: "Claim, supporting case, what must be true, what proves it wrong, and the live counter-thesis. Then see which backers actually hold a position.",
    icon: BookOpen,
  },
  {
    n: "03",
    title: "Test it against your rules",
    body: "Discipline, Explorer, Contrarian or your own thresholds. Crowding, win rate with real sample sizes, entry drift and a written invalidation rule decide Approved or Blocked, with reasons.",
    icon: ShieldCheck,
  },
  {
    n: "04",
    title: "Track it in your paper portfolio",
    body: "Approved ideas become paper positions. Sync live re-reads Centaur: when the thesis ends or backers leave past your limit, CRUX flags the exit and records it.",
    icon: Target,
  },
];

const FEATURES = [
  {
    title: "Five live signal views, one verdict",
    body: "Crowd Fade, Smart Money vs Crowd, Early Opportunities, Specialist Ideas and Trending are combined into four plain regimes: Crowded trade, Stealth Alpha, Crowded Momentum and Neutral.",
    icon: CandlestickChart,
  },
  {
    title: "Gatekeeper sheet",
    body: "Overview, Thesis and Gate tabs in one sheet. Switch from Discipline to Contrarian and watch the same live data move from Blocked to Approved.",
    icon: ShieldCheck,
  },
  {
    title: "Backers who actually hold",
    body: "Centaur shows who supports a thesis with a voice or a view. CRUX also checks who holds an open position, so attrition is measured against real positioning.",
    icon: Bookmark,
  },
  {
    title: "Search across the tape",
    body: "One search bar for live setups, structured theses, themes and tracked X traders. Preview a tracked X account's 30D record before importing it.",
    icon: Search,
  },
  {
    title: "Decision log",
    body: "Every refusal, approval, override and triggered exit is recorded with its evidence snapshot, rule breakdown, sources and Centaur request IDs.",
    icon: GitBranch,
  },
  {
    title: "Ended theses",
    body: "Real theses Centaur ended — invalidated, played out or expired — with citations attached. A clear record of when a thesis stops being true.",
    icon: Archive,
  },
];

const DATA_READS = [
  ["Crowd Fade", "Crowded side, trader count, net, open return and fade direction."],
  ["Smart Money vs Crowd", "Leader direction, gap and eligible cohort sizes."],
  ["Early Opportunities", "Early positioning, movement and open return."],
  ["Specialist Ideas", "Evaluated specialist clusters with win rates."],
  ["Trending · 7D", "Positioning acceleration by trader count and net."],
  ["Structured theses", "Claim, statement, what must be true, invalidation rule, debate and live backers."],
  ["Trader stats", "30D win rate, scored sample and coverage per backer."],
  ["Ended theses", "State, end reason, check and citations for the ended-theses review."],
];

function PhoneFrame({
  src,
  alt,
  className,
  priority = false,
}: {
  src: string;
  alt: string;
  className?: string;
  priority?: boolean;
}) {
  return (
    <div
      className={cx(
        "relative overflow-hidden rounded-[44px] border-[6px] border-[#26263a] bg-[#ffffff] shadow-[0_50px_100px_-38px_rgba(0,0,0,0.9)]",
        className,
      )}
    >
      <div className="aspect-[390/844] overflow-hidden rounded-[37px] bg-[#f6f5fb]">
        <Image
          src={src}
          alt={alt}
          width={780}
          height={1688}
          priority={priority}
          className="h-full w-full object-cover object-top"
        />
      </div>
    </div>
  );
}

export default function LandingPage() {
  return (
    <div className="crux-app">
      {/* ---------------------------- Slim landing header ---------------------------- */}
      <header className="sticky top-0 z-40 border-b border-line/70 bg-[#f6f5fb]/82 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3.5 sm:px-6 lg:px-8">
          <Link href="/" className="flex items-center gap-2.5" aria-label="CRUX home">
            <span className="flex h-9 w-9 items-center justify-center rounded-[12px] border border-[#d9d3f5] bg-[#f0edff] text-[#5b48f5]">
              <LogoMark className="h-[17px] w-[17px]" />
            </span>
            <span className="min-w-0 leading-none">
              <span className="block font-display text-[17px] font-bold tracking-[0.14em] text-fg">
                CRUX
              </span>
              <span className="mt-1 hidden font-mono text-[9px] uppercase tracking-[0.13em] text-mute sm:block">
                Permission layer
              </span>
            </span>
          </Link>
          <nav className="hidden items-center gap-7 text-[13px] font-medium text-dim sm:flex">
            <a href="#how-it-works" className="transition hover:text-fg">
              How it works
            </a>
            <Link href="/replay" className="inline-flex items-center gap-1 font-semibold text-[#4f3ef0] transition hover:text-[#3a2bd0]">
              Trader replay <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
            <a href="#inside" className="transition hover:text-fg">
              Inside the app
            </a>
            <a href="#data" className="transition hover:text-fg">
              Centaur data
            </a>
          </nav>
          <Link
            href="/app"
            className="inline-flex items-center gap-1.5 rounded-full bg-[#5b48f5] px-4 py-2.5 text-[13px] font-semibold text-white transition hover:bg-[#4a38e0] active:scale-[0.98]"
          >
            Open app <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </header>

      <main>
        {/* ---------------------------------- HERO ---------------------------------- */}
        <section className="relative overflow-hidden">
          <div
            aria-hidden
            className="pointer-events-none absolute left-1/2 top-[-180px] -z-10 h-[560px] w-[1000px] -translate-x-1/2 rounded-full bg-[#5b48f5]/[0.2] blur-[130px]"
          />
          <div
            aria-hidden
            className="pointer-events-none absolute right-[-160px] top-[420px] -z-10 h-[420px] w-[420px] rounded-full bg-[#6fd6a7]/[0.06] blur-[110px]"
          />
          <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 pb-16 pt-12 sm:px-6 sm:pt-16 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:gap-8 lg:px-8 lg:pb-24 lg:pt-20">
            <div className="text-center lg:text-left">
              <div className="inline-flex items-center gap-2 rounded-full border border-line bg-panel/70 px-3.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-[#5b48f5]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#5b48f5]" />
                Built on Centaur API v2
              </div>
              <h1 className="mt-6 font-display text-[40px] font-semibold leading-[1.03] tracking-[-0.035em] text-fg sm:text-[54px] lg:text-[58px]">
                Check the trade.
                <span className="mt-1 block text-[#5b48f5]">
                  Then track
                  <span className="block">the reason.</span>
                </span>
              </h1>
              <p className="mx-auto mt-5 max-w-xl text-[15.5px] leading-relaxed text-dim sm:text-[17px] lg:mx-0">
                CRUX is the permission layer for social trades. Before you follow a call on X or
                Telegram, it checks crowd positioning, leadership divergence, backer holdings and
                the thesis&apos;s own invalidation rule — then tracks the idea in a paper portfolio
                and flags when the reason no longer holds.
              </p>
              <div className="mt-7 flex flex-wrap items-center justify-center gap-3 lg:justify-start">
                <Link
                  href="/app"
                  className="inline-flex items-center gap-2 rounded-full bg-[#5b48f5] px-6 py-3.5 text-[15px] font-semibold text-white transition hover:bg-[#4a38e0] active:scale-[0.98]"
                >
                  Open the app <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/replay"
                  className="inline-flex items-center gap-2 rounded-full border border-[#c9c1f7] bg-white px-5 py-3.5 text-[15px] font-semibold text-[#4f3ef0] shadow-soft transition hover:border-[#9f92f2] hover:bg-[#f8f7ff] active:scale-[0.98]"
                >
                  <Users className="h-4 w-4" /> Trader replay
                </Link>
                <a
                  href="#how-it-works"
                  className="inline-flex items-center gap-1 px-1.5 py-2 text-[13px] font-medium text-mute transition hover:text-fg"
                >
                  See how it works
                </a>
              </div>
              <div className="mt-5 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-[12px] text-mute lg:justify-start">
                <span className="inline-flex items-center gap-1.5">
                  <Check className="h-3.5 w-3.5 text-[#0a7a57]" /> Opens on Home
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Check className="h-3.5 w-3.5 text-[#0a7a57]" /> No signup, no wallet
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Check className="h-3.5 w-3.5 text-[#0a7a57]" /> Paper portfolio only
                </span>
              </div>
            </div>

            {/* Phone preview + floating cards */}
            <div className="relative mx-auto w-full max-w-[480px]">
              <div
                aria-hidden
                className="pointer-events-none absolute left-1/2 top-1/2 -z-10 h-[430px] w-[430px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#5b48f5]/[0.26] blur-[90px]"
              />
              <div className="relative z-10 mx-auto w-[236px] sm:w-[264px]">
                <PhoneFrame src="/preview/home.png" alt="CRUX Home screen showing the live market pulse" priority />
              </div>

              <div
                aria-hidden
                className="absolute left-1/2 top-16 z-20 hidden w-[224px] -translate-x-[356px] rounded-[22px] border border-line bg-[#ffffff]/95 p-4 text-left shadow-[0_30px_60px_-24px_rgba(0,0,0,0.85)] backdrop-blur-xl xl:block"
              >
                <div className="font-mono text-[9px] uppercase tracking-[0.14em] text-mute">
                  Gate verdict
                </div>
                <div className="mt-1.5 font-display text-[21px] font-semibold leading-tight text-[#d23c50]">
                  Blocked
                </div>
                <div className="mt-1 text-[11.5px] text-dim">Crowded trade · 6/7 checks</div>
                <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-line">
                  <div className="h-full w-[86%] rounded-full bg-gradient-to-r from-[#5b48f5] to-[#d23c50]" />
                </div>
              </div>

              <div
                aria-hidden
                className="absolute left-1/2 top-[196px] z-20 hidden w-[246px] translate-x-[138px] rounded-[22px] border border-line bg-[#ffffff]/95 p-4 text-left shadow-[0_30px_60px_-24px_rgba(0,0,0,0.85)] backdrop-blur-xl xl:block"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[12px] font-semibold text-fg">Backers at record</span>
                  <span className="font-mono text-[10.5px] text-[#0a7a57]">27 / 45 holding</span>
                </div>
                <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-line">
                  <div className="h-full w-[60%] rounded-full bg-[#6fd6a7]" />
                </div>
                <div className="mt-2 text-[11px] text-mute">
                  Support and open positions counted separately
                </div>
              </div>

              <div
                aria-hidden
                className="absolute bottom-16 left-1/2 z-20 hidden w-[230px] -translate-x-[334px] items-start gap-3 rounded-[22px] border border-line bg-[#ffffff]/95 p-4 text-left shadow-[0_30px_60px_-24px_rgba(0,0,0,0.85)] backdrop-blur-xl lg:flex xl:hidden"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#d9d3f5] bg-[#f0edff] text-[#5b48f5]">
                  <Sparkles className="h-4 w-4" />
                </span>
                <div>
                  <div className="text-[12.5px] font-semibold text-fg">What do you believe?</div>
                  <div className="mt-0.5 text-[11px] leading-snug text-mute">
                    One sentence → live theses that fit
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Manifesto strip */}
          <div className="border-y border-line bg-[#f1efff]/70">
            <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-x-8 gap-y-2 px-4 py-4 text-center font-mono text-[10px] uppercase tracking-[0.14em] text-mute sm:px-6 lg:justify-between lg:px-8">
              <span>Signals propose.</span>
              <span className="text-fg">Your rules decide.</span>
              <span>No invented data.</span>
              <span className="text-[#5b48f5]">Paper portfolio only.</span>
            </div>
          </div>
        </section>

        {/* ------------------------------ TRADER REPLAY ------------------------------ */}
        <section id="replay" className="mx-auto max-w-6xl scroll-mt-24 px-4 pt-14 sm:px-6 sm:pt-20 lg:px-8">
          <div className="relative overflow-hidden rounded-[32px] border border-[#d3ccf5] bg-[linear-gradient(135deg,#f3f0ff_0%,#ffffff_55%,#f8f7ff_100%)] p-5 sm:p-8 lg:p-10">
            <span
              aria-hidden
              className="pointer-events-none absolute -right-20 -top-24 h-80 w-80 rounded-full bg-[#5b48f5]/[0.18] blur-3xl"
            />
            <div className="relative grid gap-7 lg:grid-cols-[minmax(0,0.88fr)_minmax(0,1.12fr)] lg:items-center lg:gap-9">
              <div>
                <div className="inline-flex items-center gap-2 rounded-full border border-[#d9d3f5] bg-white/80 px-3 py-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#5b48f5]">
                  <Users className="h-3.5 w-3.5" /> New · Trader replay
                </div>
                <h2 className="mt-4 font-display text-[30px] font-semibold leading-[1.05] tracking-[-0.03em] text-fg sm:text-[38px]">
                  What if you followed
                  <span className="block text-[#5b48f5]">every call?</span>
                </h2>
                <p className="mt-3 max-w-lg text-[14px] leading-relaxed text-dim sm:text-[15px]">
                  Pick up to three tracked X accounts. Set the hold, stop-loss and size per call.
                  CRUX replays their real Centaur positions from the last 90 days as a paper equity
                  curve against BTC.
                </p>
                <ul className="mt-4 grid gap-2 text-[12.5px] leading-snug text-dim sm:grid-cols-2">
                  {[
                    "Basket of tracked X accounts",
                    "Hold 1D, 7D or 30D",
                    "Stop-loss cap and size per call",
                    "Real Centaur entries · daily closes · BTC benchmark",
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2">
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0a7a57]" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
                <div className="mt-6 flex flex-wrap items-center gap-3">
                  <Link
                    href="/replay"
                    className="inline-flex items-center gap-2 rounded-full bg-[#5b48f5] px-5 py-3 text-[14px] font-semibold text-white shadow-hero transition hover:bg-[#4a38e0] active:scale-[0.98]"
                  >
                    Open Trader replay <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link
                    href="/portfolio?tab=replay"
                    className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-4 py-3 text-[13px] font-medium text-fg transition hover:border-line2"
                  >
                    Open in the app <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
                <p className="mt-3 font-mono text-[9.5px] uppercase tracking-[0.1em] text-mute">
                  No onboarding on the public page · paper only
                </p>
              </div>
              <Link
                href="/replay"
                aria-label="Open Trader replay"
                className="group block overflow-hidden rounded-[24px] border border-line bg-white shadow-[0_30px_80px_-45px_rgba(45,32,120,0.55)] transition hover:border-[#b9aff0]"
              >
                <Image
                  src="/preview/trader-replay.webp"
                  alt="CRUX Trader replay screen: pick tracked X accounts, hold, stop-loss and size per call, then view the paper equity curve against BTC"
                  width={1132}
                  height={1060}
                  className="h-auto w-full"
                />
              </Link>
            </div>
          </div>
        </section>

        {/* ------------------------------ HOW IT WORKS ------------------------------ */}
        <section id="how-it-works" className="mx-auto max-w-6xl scroll-mt-24 px-4 pt-16 sm:px-6 sm:pt-20 lg:px-8">
          <div className="max-w-2xl">
            <p className="font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-[#5b48f5]">
              How it works
            </p>
            <h2 className="mt-3 font-display text-[32px] font-semibold leading-[1.08] tracking-[-0.025em] text-fg sm:text-[40px]">
              From one sentence to a tracked, tested thesis.
            </h2>
            <p className="mt-3 text-[14.5px] leading-relaxed text-dim">
              CRUX follows the way conviction actually forms: a belief, the evidence for and
              against it, the guardrails you demand before entering — and a plan for being wrong.
            </p>
          </div>

          <div className="mt-8 grid gap-3 md:grid-cols-2">
            {STEPS.map((s) => {
              const Icon = s.icon;
              return (
                <div
                  key={s.n}
                  className="group relative overflow-hidden rounded-[24px] border border-line bg-panel p-5 transition hover:border-line2 sm:p-6"
                >
                  <div className="flex items-center justify-between">
                    <span className="flex h-10 w-10 items-center justify-center rounded-full border border-[#d9d3f5] bg-[#f0edff] text-[#5b48f5]">
                      <Icon className="h-[18px] w-[18px]" />
                    </span>
                    <span className="font-mono text-[11px] tracking-[0.1em] text-mute">{s.n}</span>
                  </div>
                  <h3 className="mt-5 font-display text-[21px] font-semibold tracking-[-0.015em] text-fg">
                    {s.title}
                  </h3>
                  <p className="mt-2 text-[13.5px] leading-relaxed text-dim">{s.body}</p>
                </div>
              );
            })}
          </div>
        </section>

        {/* ------------------------------ INSIDE THE APP ------------------------------ */}
        <section id="inside" className="scroll-mt-24 pt-16 sm:pt-24">
          <div className="mx-auto max-w-6xl px-4 text-center sm:px-6 lg:px-8">
            <p className="font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-[#5b48f5]">
              Inside the app
            </p>
            <h2 className="mx-auto mt-3 max-w-3xl font-display text-[32px] font-semibold leading-[1.08] tracking-[-0.025em] text-fg sm:text-[40px]">
              Five tabs. One continuous loop from idea to record.
            </h2>
            <p className="mx-auto mt-3 max-w-2xl text-[14.5px] leading-relaxed text-dim">
              Home reads the market. Theses turns a belief into a live idea. Search finds anything
              in the universe. Terminal shows what Centaur sees and opens the gate. Portfolio holds
              your paper portfolio, holdings check, trader replay, track record, watchlist, rules and
              decision log.
            </p>
          </div>

          <div className="no-scrollbar mt-10 flex snap-x snap-mandatory gap-6 overflow-x-auto px-4 pb-6 sm:px-6 lg:mx-auto lg:max-w-6xl lg:justify-center lg:gap-9 lg:overflow-visible lg:px-8">
            {[
              {
                src: "/preview/home.png",
                title: "Home",
                sub: "Market pulse, live theses, themes & set-up checklist",
              },
              {
                src: "/preview/theses.png",
                title: "Theses",
                sub: "Discover idea cards, state a belief, My theses",
              },
              {
                src: "/preview/gate.png",
                title: "Gatekeeper",
                sub: "Overview, Thesis & Gate tabs in one sheet",
              },
              {
                src: "/preview/portfolio.png",
                title: "Portfolio",
                sub: "Paper portfolio, watchlist, rules & decision log",
              },
            ].map((p) => (
              <div key={p.src} className="w-[214px] shrink-0 snap-center sm:w-[228px]">
                <div className="rounded-[38px] border-[6px] border-[#26263a] bg-[#ffffff] shadow-[0_34px_64px_-30px_rgba(0,0,0,0.9)]">
                  <div className="aspect-[390/844] overflow-hidden rounded-[32px] bg-[#f6f5fb]">
                    <Image
                      src={p.src}
                      alt={`${p.title} screen in the CRUX app`}
                      width={780}
                      height={1688}
                      className="h-full w-full object-cover object-top"
                    />
                  </div>
                </div>
                <div className="mt-4 text-center">
                  <div className="font-display text-[15px] font-semibold text-fg">{p.title}</div>
                  <div className="mt-1 text-[12px] leading-snug text-mute">{p.sub}</div>
                </div>
              </div>
            ))}
          </div>

          <div className="mx-auto mt-6 flex max-w-6xl flex-wrap items-center justify-center gap-3 px-4 sm:px-6 lg:px-8">
            {[
              { href: "/app", label: "Open Home", icon: Sparkles },
              { href: "/theses", label: "Explore Theses", icon: BookOpen },
              { href: "/replay", label: "Open Trader replay", icon: Users },
              { href: "/search", label: "Try Search", icon: Search },
              { href: "/terminal", label: "Open Terminal", icon: CandlestickChart },
              { href: "/portfolio?tab=rules", label: "See your rules", icon: ShieldCheck },
            ].map((l) => {
              const Icon = l.icon;
              return (
                <Link
                  key={l.href}
                  href={l.href}
                  className="inline-flex items-center gap-1.5 rounded-full border border-line bg-panel px-4 py-2.5 text-[12.5px] font-medium text-dim transition hover:border-line2 hover:text-fg"
                >
                  <Icon className="h-3.5 w-3.5 text-[#5b48f5]" /> {l.label}
                  <ArrowUpRight className="h-3 w-3" />
                </Link>
              );
            })}
          </div>
        </section>

        {/* --------------------------------- FEATURES --------------------------------- */}
        <section className="mx-auto max-w-6xl px-4 pt-16 sm:px-6 sm:pt-24 lg:px-8">
          <div className="max-w-2xl">
            <p className="font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-[#5b48f5]">
              What makes it different
            </p>
            <h2 className="mt-3 font-display text-[32px] font-semibold leading-[1.08] tracking-[-0.025em] text-fg sm:text-[40px]">
              Most apps show you the call. CRUX shows you the reasoning.
            </h2>
          </div>
          <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f) => {
              const Icon = f.icon;
              return (
                <div
                  key={f.title}
                  className="rounded-[24px] border border-line bg-panel p-5 transition hover:border-line2"
                >
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-line bg-[#f4f2fc] text-[#5b48f5]">
                    <Icon className="h-[18px] w-[18px]" />
                  </span>
                  <h3 className="mt-4 font-display text-[17px] font-semibold tracking-[-0.01em] text-fg">
                    {f.title}
                  </h3>
                  <p className="mt-2 text-[13px] leading-relaxed text-dim">{f.body}</p>
                </div>
              );
            })}
          </div>
        </section>

        {/* ------------------------------- CENTAUR DATA ------------------------------- */}
        <section id="data" className="mx-auto max-w-6xl scroll-mt-24 px-4 pt-16 sm:px-6 sm:pt-24 lg:px-8">
          <div className="grid gap-8 rounded-[32px] border border-line bg-[linear-gradient(150deg,#ffffff_0%,#ffffff_55%,#f8f7ff_100%)] p-6 sm:p-8 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:p-10">
            <div>
              <p className="font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-[#5b48f5]">
                Driven by Centaur API v2
              </p>
              <h2 className="mt-3 font-display text-[30px] font-semibold leading-[1.1] tracking-[-0.025em] text-fg sm:text-[36px]">
                Nothing here is invented. When the API is down, CRUX says so.
              </h2>
              <p className="mt-3 text-[14px] leading-relaxed text-dim">
                CRUX is not a thin layer over one endpoint. Every verdict combines real Centaur v2
                reads — signals, structured theses, live backers, 30D track records, ended theses and
                signed webhooks. Remove Centaur and the product stops working, by design.
              </p>
              <div className="mt-6 flex flex-wrap gap-2">
                {["Crowd Fade", "Smart Money vs Crowd", "Early Opportunities", "Specialist Ideas", "Trending 7D", "Theses", "Trader stats", "Webhooks"].map(
                  (chip) => (
                    <span
                      key={chip}
                      className="rounded-full border border-line bg-[#f1efff] px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.08em] text-dim"
                    >
                      {chip}
                    </span>
                  ),
                )}
              </div>
            </div>
            <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
              {DATA_READS.map(([name, descGV]) => (
                <div key={name} className="border-t border-line pt-3.5">
                  <h3 className="font-display text-[14.5px] font-semibold text-fg">{name}</h3>
                  <p className="mt-1 text-[12.5px] leading-relaxed text-mute">{descGV}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* --------------------------------- CTA BAND --------------------------------- */}
        <section className="mx-auto max-w-6xl px-4 pt-16 sm:px-6 lg:px-8">
          <div className="relative overflow-hidden rounded-[32px] border border-[#d3ccf5] bg-[linear-gradient(135deg,#f0edff_0%,#f6f4ff_55%,#ffffff_100%)] p-7 sm:p-10">
            <span
              aria-hidden
              className="pointer-events-none absolute -right-16 -top-24 h-72 w-72 rounded-full bg-[#5b48f5]/[0.24] blur-3xl"
            />
            <div className="relative grid gap-6 md:grid-cols-[1fr_auto] md:items-center">
              <div>
                <div className="inline-flex items-center gap-2 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#5b48f5]">
                  <Archive className="h-3.5 w-3.5" /> Ended theses
                </div>
                <h2 className="mt-3 max-w-2xl font-display text-[28px] font-semibold leading-[1.1] tracking-[-0.025em] text-fg sm:text-[36px]">
                  Theses end every day. CRUX is built to notice.
                </h2>
                <p className="mt-3 max-w-xl text-[14px] leading-relaxed text-dim">
                  Invalidated, played out or expired — with Centaur&apos;s citations attached. Track
                  the reason from the start, so you are not still holding a thesis that no longer
                  exists.
                </p>
              </div>
              <Link
                href="/app"
                className="inline-flex items-center justify-center gap-2 rounded-full bg-[#5b48f5] px-6 py-3.5 text-[15px] font-semibold text-white transition hover:bg-[#4a38e0] active:scale-[0.98]"
              >
                Open the app <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
            <div className="relative mt-6 flex flex-wrap items-center gap-x-5 gap-y-1.5 border-t border-line pt-5 text-[12px] text-mute">
              <span>Centaur API v2</span>
              <span>Live positioning · theses · track records</span>
              <span className="md:ml-auto">Paper portfolio only — no orders, no custody.</span>
            </div>
          </div>
        </section>
      </main>

      {/* ---------------------------------- FOOTER ---------------------------------- */}
      <footer className="mx-auto mt-14 max-w-6xl px-4 pb-10 sm:px-6 lg:px-8">
        <div className="flex flex-col items-center justify-between gap-4 border-t border-line pt-7 sm:flex-row">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-[10px] border border-[#d9d3f5] bg-[#f0edff] text-[#5b48f5]">
              <LogoMark className="h-[15px] w-[15px]" />
            </span>
            <span className="text-[12.5px] text-mute">
              CRUX · Permission layer for social trades · Built on Centaur API v2
            </span>
          </div>
          <nav className="flex items-center gap-5 text-[12.5px] font-medium text-dim">
            <Link href="/app" className="transition hover:text-fg">
              Home
            </Link>
            <Link href="/theses" className="transition hover:text-fg">
              Theses
            </Link>
            <Link href="/terminal" className="transition hover:text-fg">
              Terminal
            </Link>
            <Link href="/replay" className="transition hover:text-fg">
              Trader replay
            </Link>
            <Link href="/portfolio?tab=ledger" className="transition hover:text-fg">
              Decision log
            </Link>
            <a
              href="https://github.com/kaelah971/crux-centaur"
              target="_blank"
              rel="noopener noreferrer"
              className="transition hover:text-fg"
            >
              GitHub
            </a>
          </nav>
        </div>
      </footer>
    </div>
  );
}
