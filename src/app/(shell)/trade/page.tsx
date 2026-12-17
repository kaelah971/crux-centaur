import Link from "next/link";
import { AlertTriangle, RefreshCw } from "lucide-react";
import { TradePageClient } from "@/components/app/TradePageClient";
import { describeCentaurError } from "@/lib/centaur";
import { summarizePositions } from "@/lib/book-engine";
import { buildInspectBundle, fetchOpenPositions } from "@/lib/hydrate";
import type { AssetPositionSummary } from "@/lib/types";

export const dynamic = "force-dynamic";

function parseId(value: string | string[] | undefined): number | null {
  const raw = Array.isArray(value) ? value[0] : value;
  if (!raw) return null;
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : null;
}

export default async function TradePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const assetId = parseId(sp.asset);
  const thesisId = parseId(sp.thesis);

  if (assetId === null) {
    return (
      <main className="mx-auto max-w-xl px-4 py-12 sm:px-6">
        <div className="rounded-[28px] border border-line bg-panel p-6">
          <h1 className="font-display text-[22px] font-semibold tracking-tight text-fg">
            Pick a live thesis first
          </h1>
          <p className="mt-2 text-[13px] leading-relaxed text-dim">
            A Trade Card needs a live Centaur asset. Open the Theses feed or state a belief and CRUX
            will bring you here with the best live match.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link
              href="/theses"
              className="inline-flex items-center gap-2 rounded-full bg-[#5b48f5] px-4 py-2.5 text-[13px] font-semibold text-white"
            >
              Browse live theses
            </Link>
            <Link
              href="/app"
              className="inline-flex items-center gap-2 rounded-full border border-line px-4 py-2.5 text-[13px] font-medium text-fg"
            >
              Back to Home
            </Link>
          </div>
        </div>
      </main>
    );
  }

  let bundle;
  try {
    bundle = await buildInspectBundle(assetId, thesisId);
  } catch (err) {
    return (
      <main className="mx-auto max-w-xl px-4 py-12 sm:px-6">
        <div className="rounded-[28px] border border-line bg-panel p-6">
          <div className="flex items-center gap-2.5 text-[15px] font-semibold text-[#d23c50]">
            <AlertTriangle className="h-5 w-5" />
            Could not load live Centaur data
          </div>
          <p className="mt-2 break-words text-[13px] leading-relaxed text-dim">
            {describeCentaurError(err)}
          </p>
          <Link
            href={`/trade?asset=${assetId}${thesisId ? `&thesis=${thesisId}` : ""}`}
            className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#5b48f5] px-4 py-2.5 text-[13px] font-semibold text-white"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Retry live load
          </Link>
        </div>
      </main>
    );
  }

  let positions: AssetPositionSummary | null = null;
  let positionsNote: string | null = null;
  try {
    const posRes = await fetchOpenPositions([assetId], 200);
    if (posRes) {
      positions = summarizePositions(
        assetId,
        posRes.data.results ?? [],
        Boolean(posRes.data.meta?.hasMore),
      );
    }
  } catch {
    positionsNote = "Live open-position book unavailable right now.";
  }

  return (
    <TradePageClient
      key={`${assetId}:${bundle.selectedThesis?.summary.id ?? "none"}`}
      initialBundle={bundle}
      positions={positions}
      positionsNote={positionsNote}
    />
  );
}
