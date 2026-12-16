import Link from "next/link";
import Image from "next/image";
import {
  ArrowRight,
  BookLock,
  Flame,
  Gavel,
  Radar,
  ShieldAlert,
  ShieldCheck,
  Swords,
  Target,
  Webhook,
} from "lucide-react";
import { LogoMark, cx } from "@/components/ui";

export const dynamic = "force-static";

const FEATURES = [
  {
    icon: Radar,
    title: "Divergence Radar",
    body: "Live Crowd Fade, Smart Money vs Crowd, Early Opportunities, Specialist Ideas and Trending — classified into Traps, Stealth Alpha, Momentum and Neutral.",
    tint: "bg-[#5b48f5]/[0.09] text-[#4f3ef0]",
  },
  {
    icon: Gavel,
    title: "Pre-trade policy gate",
    body: "Every thesis is checked against your guardrails with real denominators: sample floors, 30D win rate, entry drift, trap side, wrong-if and thesis liveness. Approved or blocked — with reasons.",
    tint: "bg-[#0fa875]/[0.11] text-[#0a9468]",
  },
  {
    icon: Swords,
    title: "Bull vs bear debate",
    body: "Centaur's theses carry a live crux and a counter-thesis. CRUX shows both sides, who backs each, and who actually holds a position.",
    tint: "bg-[#3b82f6]/[0.11] text-[#2563eb]",
  },
  {
    icon: Target,
    title: "Kill-switch watchbook",
    body: "Arm a thesis with its wrong-if trigger. Sync live re-reads Centaur; when the thesis ends or backers exit past your limit, the kill-switch fires.",
    tint: "bg-[#ef4468]/[0.1] text-[#dc2f55]",
  },
  {
    icon: BookLock,
    title: "Proof ledger",
    body: "Every refusal, approval, override and fired kill-switch is stored with its evidence snapshot, rule breakdown, source links and Centaur request IDs.",
    tint: "bg-[#dd8b05]/[0.13] text-[#bd7704]",
  },
  {
    icon: Webhook,
    title: "Signed webhooks",
    body: "A live Centaur v2 endpoint (thesis.ended + positioning updates) verifies signatures on the raw body and auto-fires matching tickets.",
    tint: "bg-[#0fa875]/[0.11] text-[#0a9468]",
  },
];

const STEPS = [
  {
    step: "01",
    icon: Radar,
    title: "Scan the Radar",
    body: "See which assets are crowded, which are diverging, and which are quietly setting up — before you touch X.",
    tint: "bg-[#5b48f5]/[0.09] text-[#4f3ef0]",
  },
  {
    step: "02",
    icon: Gavel,
    title: "Pass the gate",
    body: "Read the thesis, must-be-true and wrong-if. Adjust your guardrails and watch the verdict flip with live numbers.",
    tint: "bg-[#0fa875]/[0.11] text-[#0a9468]",
  },
  {
    step: "03",
    icon: ShieldCheck,
    title: "Arm the kill-switch",
    body: "Lock a paper ticket with the invalidation rule and backer snapshot. CRUX watches it and fires when the reason breaks.",
    tint: "bg-[#ef4468]/[0.1] text-[#dc2f55]",
  },
];

const PREVIEWS = [
  {
    src: "/preview/gate.png",
    title: "Gate verdict",
    sub: "Overview, Thesis & Gate tabs in one sheet",
  },
  {
    src: "/preview/watchbook.png",
    title: "Watchbook",
    sub: "Sync live, stress-test, wrong-if alerts",
  },
  {
    src: "/preview/ledger.png",
    title: "Proof Ledger",
    sub: "Receipts, graveyard & signed webhooks",
  },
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
        "relative overflow-hidden rounded-[46px] border-[7px] border-[#17151f] bg-[#17151f] shadow-[0_45px_90px_-35px_rgba(23,21,31,0.5)]",
        className,
      )}
    >
      <div className="aspect-[390/844] overflow-hidden rounded-[39px] bg-[#f2f1f7]">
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
      {/* ---------- Slim landing header (no sidebar, no tab bar) ---------- */}
      <header className="sticky top-0 z-40 border-b border-line/70 bg-[#f2f1f7]/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3.5 sm:px-6 lg:px-8">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-[13px] bg-[#5b48f5] text-white shadow-hero">
              <LogoMark className="h-[17px] w-[17px]" />
            </span>
            <span className="font-display text-[18px] font-bold tracking-[0.08em] text-fg">
              CRUX
            </span>
          </Link>
          <div className="flex items-center gap-2.5">
            <span className="hidden items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-[11.5px] font-semibold text-[#0a9468] shadow-soft sm:inline-flex">
              <span className="relative flex h-1.5 w-1.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#0fa875] opacity-60" />
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-[#0fa875]" />
              </span>
              Live · Centaur v2
            </span>
            <Link
              href="/app"
              className="inline-flex items-center gap-1.5 rounded-full bg-[#5b48f5] px-4 py-2.5 text-[13px] font-semibold text-white shadow-hero transition hover:bg-[#4d3ce6] active:scale-[0.98]"
            >
              Open app <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </header>

      <main>
        {/* ---------- Hero ---------- */}
        <section className="relative overflow-hidden">
          <div
            aria-hidden
            className="pointer-events-none absolute left-1/2 top-[-140px] -z-10 h-[560px] w-[980px] -translate-x-1/2 rounded-full bg-[#5b48f5]/[0.13] blur-[120px]"
          />
          <div
            aria-hidden
            className="pointer-events-none absolute right-[-120px] top-[380px] -z-10 h-[420px] w-[420px] rounded-full bg-[#3b82f6]/[0.1] blur-[110px]"
          />
          <div className="mx-auto max-w-6xl px-4 pt-12 text-center sm:px-6 sm:pt-16 lg:px-8 lg:pt-20">
            <div className="inline-flex items-center gap-2 rounded-full bg-white px-3.5 py-1.5 text-[11.5px] font-semibold text-[#4f3ef0] shadow-soft">
              <span className="h-1.5 w-1.5 rounded-full bg-[#5b48f5]" />
              Built live on Centaur API v2
            </div>
            <h1 className="mx-auto mt-5 max-w-4xl font-display text-[40px] font-bold leading-[1.04] tracking-tight text-fg sm:text-[56px] lg:text-[68px]">
              Don’t just copy the call.
              <span className="block text-[#5b48f5]">Know what kills it.</span>
            </h1>
            <p className="mx-auto mt-5 max-w-2xl text-[15.5px] leading-relaxed text-[#5e5b71] sm:text-[18px]">
              CRUX is a permission layer for social trades. Before you copy an X or Telegram call,
              it checks crowd positioning, leader divergence, backer holdings and the thesis’ own
              wrong-if — then arms a kill-switch that fires when the reason breaks.
            </p>
            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/radar"
                className="inline-flex items-center gap-2 rounded-full bg-[#5b48f5] px-6 py-3.5 text-[15px] font-semibold text-white shadow-hero transition hover:bg-[#4d3ce6] active:scale-[0.98]"
              >
                <Radar className="h-[18px] w-[18px]" /> Open Radar &amp; Gate
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/app"
                className="inline-flex items-center gap-2 rounded-full bg-white px-6 py-3.5 text-[15px] font-semibold text-fg shadow-soft transition hover:bg-[#faf9fd] active:scale-[0.98]"
              >
                <BookLock className="h-[18px] w-[18px] text-[#5b48f5]" /> Explore the app
              </Link>
            </div>
            <p className="mt-4 text-[12.5px] text-mute">
              Live calls, gates and kill-switches live inside the app.
            </p>

            {/* Phone mockup + floating cards */}
            <div className="relative mx-auto mt-12 max-w-4xl sm:mt-14">
              <div
                aria-hidden
                className="pointer-events-none absolute left-1/2 top-1/2 -z-10 h-[440px] w-[620px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#5b48f5]/[0.16] blur-[90px]"
              />
              <div className="relative z-10 mx-auto w-[248px] sm:w-[286px]">
                <PhoneFrame src="/preview/home.png" alt="CRUX app home screen" priority />
              </div>

              <div
                aria-hidden
                className="absolute left-1/2 top-14 z-20 hidden w-[228px] -translate-x-[332px] items-start gap-3 rounded-[22px] bg-white p-4 text-left shadow-float md:flex"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#ef4468]/[0.1] text-[#dc2f55]">
                  <ShieldAlert className="h-[18px] w-[18px]" />
                </span>
                <div>
                  <div className="text-[11.5px] font-medium text-mute">Gate verdict</div>
                  <div className="font-display text-[19px] font-bold leading-tight text-[#dc2f55]">
                    Blocked
                  </div>
                  <div className="mt-0.5 text-[11.5px] text-mute">Crowded side trap</div>
                </div>
              </div>

              <div
                aria-hidden
                className="absolute left-1/2 top-[188px] z-20 hidden w-[244px] translate-x-[88px] rounded-[22px] bg-white p-4 text-left shadow-float md:block"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-[12.5px] font-semibold text-fg">Backers at lock</span>
                  <span className="text-[11.5px] font-semibold text-[#4f3ef0]">18 / 38 holding</span>
                </div>
                <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-[#efedf6]">
                  <div className="h-full w-[47%] rounded-full bg-[#5b48f5]" />
                </div>
                <div className="mt-2 text-[11.5px] text-mute">
                  Snapshot saved when the ticket is armed
                </div>
              </div>

              <div
                aria-hidden
                className="absolute bottom-12 left-1/2 z-20 hidden w-[228px] -translate-x-[346px] items-center gap-3 rounded-[22px] bg-white p-4 text-left shadow-float lg:flex"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#0fa875]/[0.11] text-[#0a9468]">
                  <Flame className="h-[18px] w-[18px]" />
                </span>
                <div>
                  <div className="text-[13px] font-semibold text-fg">Kill-switch armed</div>
                  <div className="mt-0.5 text-[11.5px] text-mute">
                    Watching the wrong-if &amp; backers
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ---------- Inside the app ---------- */}
        <section className="mx-auto max-w-6xl px-4 pt-16 sm:px-6 sm:pt-20 lg:px-8">
          <div className="text-center">
            <div className="inline-flex items-center gap-2 rounded-full bg-white px-3.5 py-1.5 text-[11.5px] font-semibold text-[#4f3ef0] shadow-soft">
              Inside the app
            </div>
            <h2 className="mt-3 font-display text-[30px] font-bold tracking-tight text-fg sm:text-[38px]">
              A trading app built for signals, not noise
            </h2>
            <p className="mx-auto mt-3 max-w-2xl text-[14.5px] leading-relaxed text-[#5e5b71]">
              Home shows the top signal and regime tiles. Tap any asset to open a tabbed Gatekeeper
              sheet — Overview, Thesis, Gate. Arm a kill-switch, then watch it in the Watchbook.
            </p>
          </div>

          <div className="no-scrollbar -mx-4 mt-9 flex snap-x snap-mandatory justify-start gap-5 overflow-x-auto px-4 pb-5 sm:px-6 lg:mx-0 lg:justify-center lg:gap-9 lg:overflow-visible lg:px-0">
            {PREVIEWS.map((p) => (
              <div key={p.src} className="w-[216px] shrink-0 snap-center sm:w-[236px]">
                <div className="rounded-[38px] border-[6px] border-[#17151f] bg-[#17151f] shadow-[0_34px_64px_-32px_rgba(23,21,31,0.5)]">
                  <div className="aspect-[390/844] overflow-hidden rounded-[32px] bg-[#f2f1f7]">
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
                  <div className="mt-0.5 text-[12px] text-mute">{p.sub}</div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* ---------- How it works ---------- */}
        <section id="how-it-works" className="mx-auto max-w-6xl scroll-mt-24 px-4 pt-14 sm:px-6 lg:px-8">
          <div className="text-center">
            <div className="inline-flex items-center gap-2 rounded-full bg-white px-3.5 py-1.5 text-[11.5px] font-semibold text-[#4f3ef0] shadow-soft">
              How it works
            </div>
            <h2 className="mt-3 font-display text-[30px] font-bold tracking-tight text-fg sm:text-[38px]">
              Scan. Gate. Arm.
            </h2>
          </div>
          <div className="mt-7 grid gap-4 md:grid-cols-3">
            {STEPS.map((s) => {
              const Icon = s.icon;
              return (
                <div
                  key={s.step}
                  className="rounded-[28px] bg-white p-6 shadow-soft transition hover:-translate-y-0.5"
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={cx(
                        "flex h-11 w-11 items-center justify-center rounded-[16px]",
                        s.tint,
                      )}
                    >
                      <Icon className="h-5 w-5" />
                    </span>
                    <span className="font-display text-[26px] font-bold tracking-tight text-[#e9e6f2]">
                      {s.step}
                    </span>
                  </div>
                  <h3 className="mt-5 font-display text-[19px] font-semibold tracking-tight text-fg">
                    {s.title}
                  </h3>
                  <p className="mt-1.5 text-[13.5px] leading-relaxed text-[#5e5b71]">{s.body}</p>
                </div>
              );
            })}
          </div>
        </section>

        {/* ---------- Features ---------- */}
        <section className="mx-auto max-w-6xl px-4 pt-16 sm:px-6 lg:px-8">
          <div className="text-center">
            <div className="inline-flex items-center gap-2 rounded-full bg-white px-3.5 py-1.5 text-[11.5px] font-semibold text-[#4f3ef0] shadow-soft">
              Driven by Centaur data
            </div>
            <h2 className="mt-3 font-display text-[30px] font-bold tracking-tight text-fg sm:text-[38px]">
              Signals propose. Permissions govern.
            </h2>
            <p className="mx-auto mt-3 max-w-2xl text-[14.5px] leading-relaxed text-[#5e5b71]">
              Crowd Fade, Smart Money vs Crowd, Early Opportunities, Specialist Ideas, Trending,
              structured theses with debates and live backers, verified 30D track records — fused
              into one deterministic gate.
            </p>
          </div>
          <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f) => {
              const Icon = f.icon;
              return (
                <div key={f.title} className="rounded-[28px] bg-white p-6 shadow-soft">
                  <span
                    className={cx(
                      "inline-flex h-11 w-11 items-center justify-center rounded-[16px]",
                      f.tint,
                    )}
                  >
                    <Icon className="h-5 w-5" />
                  </span>
                  <h3 className="mt-4 font-display text-[17px] font-semibold tracking-tight text-fg">
                    {f.title}
                  </h3>
                  <p className="mt-1.5 text-[13.5px] leading-relaxed text-[#5e5b71]">{f.body}</p>
                </div>
              );
            })}
          </div>
        </section>

        {/* ---------- CTA band ---------- */}
        <section className="mx-auto max-w-6xl px-4 pt-16 sm:px-6 lg:px-8">
          <div className="relative overflow-hidden rounded-[36px] bg-gradient-to-br from-[#6d5bff] via-[#5b48f5] to-[#4636d8] p-7 text-white shadow-hero sm:p-10">
            <span
              aria-hidden
              className="pointer-events-none absolute -right-16 -top-24 h-72 w-72 rounded-full bg-white/10"
            />
            <span
              aria-hidden
              className="pointer-events-none absolute -bottom-28 right-32 h-64 w-64 rounded-full bg-white/[0.07]"
            />
            <span
              aria-hidden
              className="pointer-events-none absolute -left-12 bottom-[-40px] h-40 w-40 rounded-full bg-white/[0.06]"
            />
            <div className="relative grid gap-6 md:grid-cols-[1fr_auto] md:items-center">
              <div>
                <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1.5 text-[11.5px] font-semibold">
                  <Target className="h-3.5 w-3.5" /> Thesis Graveyard
                </div>
                <h2 className="mt-3 max-w-2xl font-display text-[27px] font-bold leading-tight tracking-tight sm:text-[34px]">
                  Real theses die every day. CRUX exists to catch the moment.
                </h2>
                <p className="mt-3 max-w-xl text-[14px] leading-relaxed text-white/85">
                  Invalidated, played out, expired — with Centaur’s citations attached. Arm a
                  kill-switch before you’re the last one holding a broken argument.
                </p>
              </div>
              <Link
                href="/app"
                className="inline-flex items-center justify-center gap-2 rounded-full bg-white px-6 py-3.5 text-[15px] font-semibold text-[#1a1633] shadow-sm transition hover:bg-[#fbfaff] active:scale-[0.98]"
              >
                Enter the app <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
            <div className="relative mt-6 flex flex-wrap items-center gap-x-5 gap-y-1.5 border-t border-white/15 pt-5 text-[12px] text-white/75">
              <span>Centaur API v2</span>
              <span>Live positioning · theses · track records</span>
              <span className="md:ml-auto">Paper tickets only — no orders, no custody.</span>
            </div>
          </div>
        </section>
      </main>

      {/* ---------- Footer ---------- */}
      <footer className="mx-auto mt-14 max-w-6xl px-4 pb-10 sm:px-6 lg:px-8">
        <div className="flex flex-col items-center justify-between gap-4 border-t border-line pt-7 sm:flex-row">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-[11px] bg-[#5b48f5] text-white">
              <LogoMark className="h-[15px] w-[15px]" />
            </span>
            <span className="text-[12.5px] text-mute">
              CRUX · Signal permission layer · Built on Centaur API v2
            </span>
          </div>
          <nav className="flex items-center gap-5 text-[12.5px] font-medium text-[#5e5b71]">
            <Link href="/app" className="hover:text-fg">
              Home
            </Link>
            <Link href="/radar" className="hover:text-fg">
              Radar
            </Link>
            <Link href="/ledger" className="hover:text-fg">
              Ledger
            </Link>
            <a
              href="https://github.com/kaelah971/crux-centaur"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-fg"
            >
              GitHub
            </a>
          </nav>
        </div>
      </footer>
    </div>
  );
}
