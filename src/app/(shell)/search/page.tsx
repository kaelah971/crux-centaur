import Link from "next/link";
import { AlertTriangle, RefreshCw } from "lucide-react";
import { SearchClient } from "@/components/app/SearchClient";
import { describeCentaurError } from "@/lib/centaur";
import { buildFeedTheses, buildSearchAssets } from "@/lib/feed";
import { buildRadarData } from "@/lib/hydrate";

export const dynamic = "force-dynamic";

const TABS = ["all", "assets", "theses", "traders"] as const;
type SearchTab = (typeof TABS)[number];

function first(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value) ?? "";
}

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  let radar;
  try {
    radar = await buildRadarData();
    if (radar.items.length === 0 && radar.theses.length === 0 && radar.degraded.length > 0) {
      throw new Error(radar.degraded.map((d) => `${d.source}: ${d.message}`).join(" · "));
    }
  } catch (err) {
    return (
      <main className="mx-auto max-w-xl px-4 py-12 sm:px-6">
        <div className="rounded-[28px] border border-line bg-panel p-6">
          <div className="flex items-center gap-2.5 text-[15px] font-semibold text-[#ff9c96]">
            <AlertTriangle className="h-5 w-5" />
            Search needs live Centaur data
          </div>
          <p className="mt-2 break-words text-[13px] leading-relaxed text-dim">
            {describeCentaurError(err)}
          </p>
          <Link
            href="/search"
            className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#f2ede3] px-4 py-2.5 text-[13px] font-semibold text-[#111112]"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Retry live load
          </Link>
        </div>
      </main>
    );
  }

  const rawTab = first(sp.tab).toLowerCase();
  const initialTab: SearchTab = (TABS as readonly string[]).includes(rawTab)
    ? (rawTab as SearchTab)
    : "all";
  const initialQuery = first(sp.q).slice(0, 120);

  return (
    <SearchClient
      assets={buildSearchAssets(radar)}
      theses={buildFeedTheses(radar)}
      nowIso={new Date().toISOString()}
      initialQuery={initialQuery}
      initialTab={initialTab}
    />
  );
}
