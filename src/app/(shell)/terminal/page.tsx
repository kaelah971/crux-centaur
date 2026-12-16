import Link from "next/link";
import { AlertTriangle, RefreshCw } from "lucide-react";
import { TerminalClient } from "@/components/app/TerminalClient";
import { describeCentaurError } from "@/lib/centaur";
import { buildTerminalAssets } from "@/lib/feed";
import { buildRadarData } from "@/lib/hydrate";

export const dynamic = "force-dynamic";

function parseId(value: string | string[] | undefined): number | null {
  const raw = Array.isArray(value) ? value[0] : value;
  if (!raw) return null;
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : null;
}

function first(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value) ?? "";
}

export default async function TerminalPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  let radar;
  try {
    radar = await buildRadarData();
    if (radar.items.length === 0 && radar.degraded.length > 0) {
      throw new Error(radar.degraded.map((d) => `${d.source}: ${d.message}`).join(" · "));
    }
  } catch (err) {
    return (
      <main className="mx-auto max-w-xl px-4 py-12 sm:px-6">
        <div className="rounded-[28px] border border-line bg-panel p-6">
          <div className="flex items-center gap-2.5 text-[15px] font-semibold text-[#ff9c96]">
            <AlertTriangle className="h-5 w-5" />
            The terminal needs live Centaur signals
          </div>
          <p className="mt-2 break-words text-[13px] leading-relaxed text-dim">
            {describeCentaurError(err)}
          </p>
          <p className="mt-2 text-[12.5px] leading-relaxed text-mute">
            CRUX never fills the terminal with placeholder data. Retry once the API is reachable.
          </p>
          <Link
            href="/terminal"
            className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#f2ede3] px-4 py-2.5 text-[13px] font-semibold text-[#111112]"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Retry live load
          </Link>
        </div>
      </main>
    );
  }

  const assets = buildTerminalAssets(radar);
  const initialAssetId = parseId(sp.asset);
  const initialThesisId = parseId(sp.thesis);
  const tabRaw = first(sp.tab).toLowerCase();
  const initialOpen = first(sp.open) === "1" || first(sp.open) === "true";
  const initialTab: "overview" | "thesis" | "gate" =
    tabRaw === "gate" || tabRaw === "thesis" || tabRaw === "overview"
      ? tabRaw
      : initialThesisId != null
        ? "thesis"
        : "overview";

  return (
    <TerminalClient
      assets={assets}
      initialAssetId={initialAssetId}
      initialThesisId={initialThesisId}
      initialOpen={initialOpen}
      initialTab={initialTab}
    />
  );
}
