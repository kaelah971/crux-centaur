import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { LogoMark } from "@/components/ui";
import { TraderReplayPanel } from "@/components/app/TraderReplayPanel";

export const dynamic = "force-static";

export const metadata: Metadata = {
  title: "Trader replay — what if you followed every call? · CRUX",
  description:
    "Search 350+ tracked X accounts and replay their real Centaur positions with your own hold, stop-loss and size per call. Paper equity curve against BTC. Paper only, no orders.",
  openGraph: {
    title: "CRUX Trader replay — what if you followed every call?",
    description:
      "Pick a basket from 350+ tracked X accounts, set the hold, stop-loss and size per call, then replay their real Centaur positions as a paper equity curve against BTC.",
    type: "website",
  },
  twitter: {
    card: "summary",
    title: "CRUX Trader replay — what if you followed every call?",
    description:
      "Replay 350+ tracked X traders' real Centaur positions with your own stop-loss, size and hold.",
  },
};

export default function ReplayPage() {
  return (
    <div className="min-h-screen bg-[linear-gradient(160deg,#ffffff_0%,#f7f5ff_45%,#efecff_100%)] pb-16">
      <header className="mx-auto flex max-w-[1180px] flex-wrap items-center justify-between gap-3 px-4 pb-2 pt-5 sm:px-6 lg:px-8">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-[12px] border border-[#d9d3f5] bg-[#f0edff] text-[#5b48f5]">
            <LogoMark className="h-[17px] w-[17px]" />
          </span>
          <span className="leading-none">
            <span className="block font-display text-[17px] font-bold tracking-[0.14em] text-fg">CRUX</span>
            <span className="mt-1 block font-mono text-[8.5px] uppercase tracking-[0.13em] text-mute">
              Permission layer for agentic social trades
            </span>
          </span>
        </Link>
        <div className="flex items-center gap-2">
          <Link
            href="/holdings"
            className="hidden items-center gap-1.5 rounded-full border border-line bg-white px-4 py-2 text-[12.5px] font-medium text-fg transition hover:border-line2 sm:inline-flex"
          >
            Holdings check
          </Link>
          <Link
            href="/app"
            className="inline-flex items-center gap-1.5 rounded-full bg-[#5b48f5] px-4 py-2 text-[12.5px] font-semibold text-white transition hover:bg-[#4a38e0]"
          >
            Get a recommended trade <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-[1180px] px-4 pt-3 sm:px-6 lg:px-8">
        <section className="mb-4 flex flex-col gap-3 rounded-[24px] border border-[#d3ccf5] bg-white/80 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div className="min-w-0">
            <div className="font-mono text-[9.5px] font-semibold uppercase tracking-[0.14em] text-[#5b48f5]">
              Supporting proof · not the headline
            </div>
            <p className="mt-1 max-w-2xl text-[13px] leading-relaxed text-dim">
              <b className="font-semibold text-fg">What if you followed every call?</b> See the paper
              result first, then get one rule-checked trade from your own belief.
            </p>
          </div>
          <Link
            href="/app"
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full bg-[#5b48f5] px-4 py-2.5 text-[12.5px] font-semibold text-white transition hover:bg-[#4a38e0]"
          >
            Open the app <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </section>

        <TraderReplayPanel standalone />

        <footer className="mt-6 flex flex-wrap items-center justify-between gap-2 px-1 text-[11px] text-mute">
          <span>
            CRUX · Permission layer for agentic social trades · Paper only, no orders, no custody. Not investment advice.
          </span>
          <Link href="/" className="inline-flex items-center gap-1 font-medium text-[#4f3ef0] hover:underline">
            crux-centaur.vercel.app <ArrowUpRight className="h-3 w-3" />
          </Link>
        </footer>
      </main>
    </div>
  );
}
