import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { LogoMark } from "@/components/ui";
import { TraderReplayPanel } from "@/components/app/TraderReplayPanel";

export const dynamic = "force-static";

export const metadata: Metadata = {
  title: "Trader replay — what if you followed every call? · CRUX",
  description:
    "Replay tracked X accounts' real Centaur positions with your own hold, stop-loss and size per call. Paper equity curve against BTC. Paper only, no orders.",
  openGraph: {
    title: "CRUX Trader replay — what if you followed every call?",
    description:
      "Set the hold, stop-loss and size per call, then replay a basket of tracked X traders' real Centaur positions as a paper equity curve against BTC.",
    type: "website",
  },
  twitter: {
    card: "summary",
    title: "CRUX Trader replay — what if you followed every call?",
    description:
      "Replay tracked X traders' real Centaur positions with your own SL, size and hold.",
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
              Permission layer for social trades
            </span>
          </span>
        </Link>
        <div className="flex items-center gap-2">
          <Link
            href="/holdings"
            className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-4 py-2 text-[12.5px] font-medium text-fg transition hover:border-line2"
          >
            Holdings check
          </Link>
          <Link
            href="/portfolio?tab=replay"
            className="inline-flex items-center gap-1.5 rounded-full bg-[#5b48f5] px-4 py-2 text-[12.5px] font-semibold text-white transition hover:bg-[#4a38e0]"
          >
            Open in CRUX <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-[1180px] px-4 pt-3 sm:px-6 lg:px-8">
        <TraderReplayPanel standalone />
        <footer className="mt-6 flex flex-wrap items-center justify-between gap-2 px-1 text-[11px] text-mute">
          <span>
            CRUX · Permission layer for social trades · Paper only, no orders, no custody. Not investment advice.
          </span>
          <Link href="/" className="inline-flex items-center gap-1 font-medium text-[#4f3ef0] hover:underline">
            crux-centaur.vercel.app <ArrowUpRight className="h-3 w-3" />
          </Link>
        </footer>
      </main>
    </div>
  );
}
