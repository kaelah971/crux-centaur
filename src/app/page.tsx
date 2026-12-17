import Link from "next/link";
import Image from "next/image";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  CandlestickChart,
  Check,
  GitBranch,
  Search,
  ShieldCheck,
  Sparkles,
  Target,
  Terminal,
  Users,
} from "lucide-react";
import { LogoMark, cx } from "@/components/ui";

export const dynamic = "force-static";

const STEPS = [
  {
    n: "01",
    title: "Say what you believe",
    body: "One plain-English sentence. CRUX matches it to live Centaur theses.",
    icon: Sparkles,
  },
  {
    n: "02",
    title: "Get one recommended trade",
    body: "Side, asset, the reason, and the exact rule that proves it wrong.",
    icon: Target,
  },
  {
    n: "03",
    title: "Your rules approve or block it",
    body: "Crowding, backer track record and entry drift decide, with real numbers and reasons.",
    icon: ShieldCheck,
  },
];

const PHONES = [
  {
    src: "/preview/home-tape.png",
    title: "Home",
    sub: "Market tape, live theses, themes & set-up checklist",
  },
  {
    src: "/preview/theses-belief.png",
    title: "Theses",
    sub: "Write a belief. Get a recommended trade.",
  },
  {
    src: "/preview/gate.png",
    title: "Gatekeeper",
    sub: "Approved or blocked, with every number",
  },
  {
    src: "/preview/portfolio.png",
    title: "Portfolio",
    sub: "Paper positions, rules & decision log",
  },
];

const REASONS = [
  {
    title: "A written invalidation rule on every trade",
    body: "See what proves the idea wrong before you enter, not after.",
    icon: BookOpen,
  },
  {
    title: "Your rules, not generic signals",
    body: "Discipline, Explorer, Contrarian or your own thresholds. Every verdict shows actual vs threshold.",
    icon: ShieldCheck,
  },
  {
    title: "A record you can audit",
    body: "Every approval, block, override and exit is logged with its evidence. Paper only — no orders, no custody.",
    icon: GitBranch,
  },
];

const CENTAUR_READS = [
  {
    title: "Live theses",
    body: "Claim, must-be-true, invalidation rule, counter-thesis and debate.",
  },
  {
    title: "Positioning",
    body: "Crowded side, leadership divergence, entry drift and open interest.",
  },
  {
    title: "Holders & track record",
    body: "Who actually holds, plus 30D win rate and scored sample for every backer.",
  },
  {
    title: "Tracked traders",
    body: "350+ X accounts with real calls, 90-day history and recorded entry prices.",
  },
];

const AGENT_REQUEST = `curl -s -X POST https://crux-centaur.vercel.app/api/guard \\
  -H 'content-type: application/json' \\
  -d '{"belief":"AI capex keeps running hot into 2027","preset":"discipline"}'`;

// A real Guard response captured from POST /api/guard, trimmed to the fields that matter here.
const AGENT_RESPONSE = `{
  "mode": "belief",
  "verdict": "BLOCKED",
  "recommendation": {
    "side": "LONG",
    "symbol": "ARTY",
    "action": "SKIP",
    "passedCount": 5,
    "totalRules": 7,
    "blockers": ["EXIT_LIQUIDITY_TRAP_CHECK", "LEAD_BACKER_SAMPLE_FLOOR"],
    "invalidationRule": "Reported AI usage or hyperscaler AI capital spending stalls or declines over several quarters."
  }
}`;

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
            <a href="#agents" className="transition hover:text-fg">
              For agents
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
                Permission layer for agentic social trades
              </div>
              <h1 className="mt-6 font-display text-[40px] font-semibold leading-[1.02] tracking-[-0.035em] text-fg sm:text-[52px] lg:text-[50px] xl:text-[58px]">
                One belief in.
                <span className="mt-1 block text-[#5b48f5]">
                  One checked
                  <span className="block">trade out.</span>
                </span>
              </h1>
              <p className="mx-auto mt-5 max-w-xl text-[15.5px] leading-relaxed text-dim sm:text-[17px] lg:mx-0">
                Say what you believe. Get one recommended trade, checked against your rules, with
                what proves it wrong. Agents can call the same check.
              </p>
              <div className="mt-7 flex flex-wrap items-center justify-center gap-3 lg:justify-start">
                <Link
                  href="/app"
                  className="inline-flex items-center gap-2 rounded-full bg-[#5b48f5] px-6 py-3.5 text-[15px] font-semibold text-white transition hover:bg-[#4a38e0] active:scale-[0.98]"
                >
                  Get a recommended trade <ArrowRight className="h-4 w-4" />
                </Link>
                <a
                  href="#how-it-works"
                  className="inline-flex items-center gap-2 rounded-full border border-line bg-panel px-6 py-3.5 text-[15px] font-semibold text-fg transition hover:border-line2"
                >
                  See how it works
                </a>
              </div>
              <div className="mt-5 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-[12px] text-mute lg:justify-start">
                <span className="inline-flex items-center gap-1.5">
                  <Check className="h-3.5 w-3.5 text-[#0a7a57]" /> No signup
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Check className="h-3.5 w-3.5 text-[#0a7a57]" /> Paper portfolio only
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Check className="h-3.5 w-3.5 text-[#0a7a57]" /> Live Centaur data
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
                <PhoneFrame src="/preview/home-tape.png" alt="CRUX Home screen showing the live market tape" priority />
              </div>

              <div
                aria-hidden
                className="absolute left-1/2 top-14 z-20 hidden w-[228px] -translate-x-[358px] rounded-[22px] border border-line bg-[#ffffff]/95 p-4 text-left shadow-[0_30px_60px_-24px_rgba(0,0,0,0.85)] backdrop-blur-xl xl:block"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-mute">
                    Recommended trade
                  </span>
                  <span className="rounded-full border border-[#bfe7d6] bg-[#eefbf5] px-2 py-0.5 font-mono text-[8.5px] font-semibold uppercase tracking-[0.06em] text-[#0a7a57]">
                    Approved
                  </span>
                </div>
                <div className="mt-1.5 flex items-baseline gap-2">
                  <span className="font-display text-[22px] font-semibold leading-tight text-[#0a8f68]">LONG</span>
                  <span className="font-display text-[22px] font-semibold leading-tight text-fg">CRWV</span>
                </div>
                <div className="mt-1 text-[11.5px] text-dim">From one belief · live Centaur thesis</div>
                <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-line">
                  <div className="h-full w-[100%] rounded-full bg-gradient-to-r from-[#5b48f5] to-[#6fd6a7]" />
                </div>
              </div>

              <div
                aria-hidden
                className="absolute left-1/2 top-[170px] z-20 hidden w-[240px] translate-x-[84px] rounded-[22px] border border-line bg-[#ffffff]/95 p-4 text-left shadow-[0_30px_60px_-24px_rgba(0,0,0,0.85)] backdrop-blur-xl xl:block"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-mute">Rules check</span>
                  <span className="font-mono text-[10px] font-semibold text-[#5b48f5]">8 / 8 passed</span>
                </div>
                <div className="mt-1.5 text-[13px] font-semibold text-fg">Discipline preset</div>
                <div className="mt-0.5 text-[11.5px] text-dim">Crowding · backer sample · entry drift</div>
                <div className="mt-2.5 flex items-center gap-1.5 font-mono text-[9.5px] uppercase tracking-[0.06em] text-[#0a7a57]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#0a8f68]" /> Cleared to track on paper
                </div>
              </div>

              <div
                aria-hidden
                className="absolute bottom-12 left-1/2 z-20 hidden w-[232px] -translate-x-[338px] rounded-[22px] border border-line bg-[#ffffff]/95 p-4 text-left shadow-[0_30px_60px_-24px_rgba(0,0,0,0.85)] backdrop-blur-xl lg:block xl:hidden"
              >
                <div className="font-mono text-[9px] uppercase tracking-[0.14em] text-mute">What proves it wrong</div>
                <div className="mt-1.5 text-[13px] font-semibold leading-snug text-fg">
                  AI capex guidance gets cut.
                </div>
                <div className="mt-1.5 flex items-center gap-1.5 text-[11px] text-mute">
                  <Target className="h-3 w-3 text-[#5b48f5]" /> Written invalidation rule
                </div>
              </div>
            </div>
          </div>

          {/* Manifesto strip */}
          <div className="border-y border-line bg-[#f1efff]/70">
            <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-x-8 gap-y-2 px-4 py-4 text-center font-mono text-[10px] uppercase tracking-[0.14em] text-mute sm:px-6 lg:justify-between lg:px-8">
              <span>One belief in.</span>
              <span className="text-fg">One checked trade out.</span>
              <span>No invented data.</span>
              <span className="text-[#5b48f5]">Paper portfolio only.</span>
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
              Say it. Check it. Track it.
            </h2>
            <p className="mt-3 text-[14.5px] leading-relaxed text-dim">
              No tab tour. Three steps, then the record follows.
            </p>
          </div>

          <div className="mt-8 grid gap-3 md:grid-cols-3">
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

          <div className="mt-3 flex flex-col gap-3 rounded-[24px] border border-line bg-panel px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="max-w-3xl text-[13.5px] leading-relaxed text-dim">
              <b className="font-semibold text-fg">Then the record follows.</b> Paper positions, live
              exit checks, a rules curve against BTC and a decision log of every call.
            </p>
            <Link
              href="/app"
              className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full bg-[#5b48f5] px-5 py-2.5 text-[13px] font-semibold text-white transition hover:bg-[#4a38e0] active:scale-[0.98]"
            >
              Open the app <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </section>

        {/* ------------------------------ INSIDE THE APP ------------------------------ */}
        <section id="inside" className="scroll-mt-24 pt-16 sm:pt-24">
          <div className="mx-auto max-w-6xl px-4 text-center sm:px-6 lg:px-8">
            <p className="font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-[#5b48f5]">
              Inside the app
            </p>
            <h2 className="mx-auto mt-3 max-w-4xl font-display text-[32px] font-semibold leading-[1.08] tracking-[-0.025em] text-fg sm:text-[38px] xl:text-[40px]">
              The tape. The trade. The rule check. The record.
            </h2>
            <p className="mx-auto mt-3 max-w-2xl text-[14.5px] leading-relaxed text-dim">
              Home keeps the live market tape. Theses turns your belief into a trade. Gatekeeper
              applies your rules. Portfolio tracks the paper record.
            </p>
          </div>

          <div className="no-scrollbar mt-10 flex snap-x snap-mandatory gap-6 overflow-x-auto px-4 pb-6 sm:px-6 lg:mx-auto lg:max-w-6xl lg:justify-center lg:gap-9 lg:overflow-visible lg:px-8">
            {PHONES.map((p) => (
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
              { href: "/app", label: "Get a recommended trade", icon: Sparkles },
              { href: "/theses", label: "Explore Theses", icon: BookOpen },
              { href: "/search", label: "Try Search", icon: Search },
              { href: "/terminal", label: "Open Terminal", icon: CandlestickChart },
              { href: "/portfolio?tab=rules", label: "See your rules", icon: ShieldCheck },
            ].map((l) => {
              const Icon = l.icon;
              return (
                <Link
                  key={l.href}
                  href={l.href}
                  className={cx(
                    "inline-flex items-center gap-1.5 rounded-full px-4 py-2.5 text-[12.5px] font-medium transition",
                    l.href === "/app"
                      ? "bg-[#5b48f5] font-semibold text-white hover:bg-[#4a38e0]"
                      : "border border-line bg-panel text-dim hover:border-line2 hover:text-fg",
                  )}
                >
                  <Icon className="h-3.5 w-3.5" /> {l.label}
                  <ArrowUpRight className="h-3 w-3" />
                </Link>
              );
            })}
          </div>
        </section>

        {/* --------------------------------- WHY CRUX --------------------------------- */}
        <section className="mx-auto max-w-6xl px-4 pt-16 sm:px-6 sm:pt-24 lg:px-8">
          <div className="max-w-3xl">
            <p className="font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-[#5b48f5]">
              Why CRUX
            </p>
            <h2 className="mt-3 font-display text-[32px] font-semibold leading-[1.08] tracking-[-0.025em] text-fg sm:text-[40px]">
              A recommendation without a rule check is just another call.
            </h2>
          </div>
          <div className="mt-8 grid gap-3 md:grid-cols-3">
            {REASONS.map((f) => {
              const Icon = f.icon;
              return (
                <div
                  key={f.title}
                  className="rounded-[24px] border border-line bg-panel p-5 transition hover:border-line2 sm:p-6"
                >
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-line bg-[#f4f2fc] text-[#5b48f5]">
                    <Icon className="h-[18px] w-[18px]" />
                  </span>
                  <h3 className="mt-4 font-display text-[18px] font-semibold leading-snug tracking-[-0.01em] text-fg">
                    {f.title}
                  </h3>
                  <p className="mt-2 text-[13px] leading-relaxed text-dim">{f.body}</p>
                </div>
              );
            })}
          </div>
        </section>

        {/* -------------------------------- FOR AGENTS -------------------------------- */}
        <section id="agents" className="mx-auto max-w-6xl scroll-mt-24 px-4 pt-16 sm:px-6 sm:pt-24 lg:px-8">
          <div className="relative overflow-hidden rounded-[32px] border border-[#2d2852] bg-[#17142b] p-6 text-white shadow-[0_40px_90px_-50px_rgba(23,20,43,0.9)] sm:p-8 lg:p-10">
            <div
              aria-hidden
              className="pointer-events-none absolute -left-24 -top-28 h-80 w-80 rounded-full bg-[#5b48f5]/[0.38] blur-[100px]"
            />
            <div
              aria-hidden
              className="pointer-events-none absolute -bottom-32 right-0 h-80 w-80 rounded-full bg-[#6fd6a7]/[0.12] blur-[110px]"
            />
            <div className="relative grid gap-8 lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)] lg:items-center">
              <div>
                <div className="inline-flex items-center gap-2 font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#b9afff]">
                  <Terminal className="h-3.5 w-3.5" /> For agents
                </div>
                <h2 className="mt-3 font-display text-[31px] font-semibold leading-[1.08] tracking-[-0.025em] text-white sm:text-[38px]">
                  Agents can ask the same question.
                </h2>
                <p className="mt-3 max-w-lg text-[14.5px] leading-relaxed text-[#c9c4e3]">
                  One call: belief in, rule-checked trade out. Same live Centaur data, same rules,
                  same invalidation rule your app shows.
                </p>
                <div className="mt-6 flex flex-wrap items-center gap-3">
                  <Link
                    href="/app"
                    className="inline-flex items-center gap-2 rounded-full bg-[#6c5cff] px-5 py-3 text-[14px] font-semibold text-white transition hover:bg-[#7c6dff] active:scale-[0.98]"
                  >
                    Get a recommended trade <ArrowRight className="h-4 w-4" />
                  </Link>
                  <a
                    href="/api/guard"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/[0.04] px-5 py-3 text-[14px] font-semibold text-white transition hover:border-white/40 hover:bg-white/[0.08]"
                  >
                    API docs <ArrowUpRight className="h-4 w-4" />
                  </a>
                </div>
                <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-1.5 font-mono text-[10px] uppercase tracking-[0.08em] text-[#9b94c2]">
                  <span>POST /api/guard</span>
                  <span>MCP · crux_recommend_trade</span>
                  <span>No key needed to try</span>
                </div>
              </div>

              <div className="min-w-0 overflow-hidden rounded-[22px] border border-white/10 bg-[#0f0d1f] shadow-[0_30px_60px_-30px_rgba(0,0,0,0.8)]">
                <div className="flex items-center justify-between gap-2 border-b border-white/10 px-4 py-3">
                  <div className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#ff6b6b]/80" />
                    <span className="h-2.5 w-2.5 rounded-full bg-[#f6c85f]/80" />
                    <span className="h-2.5 w-2.5 rounded-full bg-[#6fd6a7]/80" />
                  </div>
                  <span className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-[#8b85ae]">
                    REST · recommended trade
                  </span>
                </div>
                <pre className="no-scrollbar overflow-x-auto px-4 py-3.5 font-mono text-[10.5px] leading-relaxed text-[#d9d3ff] sm:text-[11px]">
                  {AGENT_REQUEST}
                </pre>
                <div className="border-t border-white/10 bg-white/[0.03] px-4 py-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-[#8b85ae]">
                      Response
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono text-[9px] uppercase tracking-[0.1em] text-[#6fd6a7]">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#6fd6a7]" /> real output
                    </span>
                  </div>
                  <pre className="mt-2 whitespace-pre-wrap break-words font-mono text-[10.5px] leading-relaxed text-[#b9e9d4]">
                    {AGENT_RESPONSE}
                  </pre>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ------------------------------- CENTAUR DATA ------------------------------- */}
        <section id="data" className="mx-auto max-w-6xl scroll-mt-24 px-4 pt-16 sm:px-6 sm:pt-24 lg:px-8">
          <div className="grid gap-8 rounded-[32px] border border-line bg-[linear-gradient(150deg,#ffffff_0%,#ffffff_55%,#f8f7ff_100%)] p-6 sm:p-8 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:p-10">
            <div>
              <p className="font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-[#5b48f5]">
                Centaur is the core
              </p>
              <h2 className="mt-3 font-display text-[30px] font-semibold leading-[1.1] tracking-[-0.025em] text-fg sm:text-[36px]">
                Nothing here is invented.
              </h2>
              <p className="mt-3 text-[14px] leading-relaxed text-dim">
                Centaur API v2 supplies every thesis, position, backer and track record. CRUX adds
                the rule check and the paper record. If Centaur is down, CRUX says so.
              </p>
              <div className="mt-6 flex flex-wrap gap-2">
                {["Live theses", "Real positioning", "Verified holders", "Signed webhooks"].map((chip) => (
                  <span
                    key={chip}
                    className="rounded-full border border-line bg-[#f1efff] px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.08em] text-dim"
                  >
                    {chip}
                  </span>
                ))}
              </div>
              <a
                href="#agents"
                className="mt-6 inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#5b48f5] hover:underline"
              >
                See the agent call <ArrowUpRight className="h-3.5 w-3.5" />
              </a>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {CENTAUR_READS.map((r, i) => (
                <div key={r.title} className="rounded-[20px] border border-line bg-white/75 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-[#5b48f5]">
                      0{i + 1}
                    </span>
                    {i === 0 ? (
                      <CandlestickChart className="h-3.5 w-3.5 text-mute" />
                    ) : i === 2 ? (
                      <Users className="h-3.5 w-3.5 text-mute" />
                    ) : (
                      <Sparkles className="h-3.5 w-3.5 text-mute" />
                    )}
                  </div>
                  <h3 className="mt-2.5 font-display text-[15.5px] font-semibold text-fg">{r.title}</h3>
                  <p className="mt-1 text-[12.5px] leading-relaxed text-mute">{r.body}</p>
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
                <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#5b48f5]">
                  Your next trade
                </div>
                <h2 className="mt-3 max-w-2xl font-display text-[28px] font-semibold leading-[1.1] tracking-[-0.025em] text-fg sm:text-[36px]">
                  Say what you believe. See what your rules say.
                </h2>
                <p className="mt-3 max-w-xl text-[14px] leading-relaxed text-dim">
                  One sentence. One recommended trade. The reason, the rule that proves it wrong and
                  the paper record to follow.
                </p>
              </div>
              <div className="flex flex-col gap-2.5 sm:flex-row md:flex-col">
                <Link
                  href="/app"
                  className="inline-flex items-center justify-center gap-2 rounded-full bg-[#5b48f5] px-6 py-3.5 text-[15px] font-semibold text-white transition hover:bg-[#4a38e0] active:scale-[0.98]"
                >
                  Get a recommended trade <ArrowRight className="h-4 w-4" />
                </Link>
                <a
                  href="#how-it-works"
                  className="inline-flex items-center justify-center gap-2 rounded-full border border-line bg-white px-6 py-3.5 text-[14px] font-semibold text-fg transition hover:border-line2"
                >
                  How it works
                </a>
              </div>
            </div>
            <div className="relative mt-6 flex flex-wrap items-center gap-x-5 gap-y-1.5 border-t border-line pt-5 text-[12px] text-mute">
              <span>Centaur API v2</span>
              <span>No signup</span>
              <span>Paper portfolio only — no orders, no custody.</span>
              <a href="#agents" className="ml-auto inline-flex items-center gap-1 font-medium text-[#5b48f5] hover:underline">
                For agents <ArrowUpRight className="h-3 w-3" />
              </a>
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
              CRUX · Permission layer for agentic social trades · Built on Centaur API v2
            </span>
          </div>
          <nav className="flex flex-wrap items-center justify-center gap-5 text-[12.5px] font-medium text-dim">
            <Link href="/app" className="transition hover:text-fg">
              Home
            </Link>
            <Link href="/theses" className="transition hover:text-fg">
              Theses
            </Link>
            <Link href="/terminal" className="transition hover:text-fg">
              Terminal
            </Link>
            <a href="/api/guard" className="transition hover:text-fg">
              API
            </a>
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
