import Link from "next/link";
import { AlertTriangle, RefreshCw } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { RadarClient } from "@/components/RadarClient";
import { describeCentaurError } from "@/lib/centaur";
import { buildRadarData } from "@/lib/hydrate";
import { computeLedgerStats } from "@/lib/ledger";
import { readState } from "@/lib/store";

export const dynamic = "force-dynamic";

function parseId(value: string | string[] | undefined): number | null {
  const raw = Array.isArray(value) ? value[0] : value;
  if (!raw) return null;
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : null;
}

function parseFilter(value: string | string[] | undefined): string | null {
  const raw = (Array.isArray(value) ? value[0] : value)?.toLowerCase().trim();
  if (!raw) return null;
  return ["trap", "traps", "stealth", "momentum", "neutral"].includes(raw) ? raw : null;
}

export default async function RadarPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const [radarResult, stateResult] = await Promise.allSettled([buildRadarData(), readState()]);

  const stats = computeLedgerStats(
    stateResult.status === "fulfilled" ? stateResult.value : { tickets: [], ledger: [] },
  );

  if (radarResult.status === "rejected") {
    return (
      <AppShell active="radar" stats={stats}>
        <main className="mx-auto max-w-xl px-4 py-12 sm:px-6">
          <div className="rounded-[28px] bg-white p-6 shadow-soft">
            <div className="flex items-center gap-2.5 text-[15px] font-semibold text-[#dc2f55]">
              <AlertTriangle className="h-5 w-5" />
              Centaur data could not be loaded
            </div>
            <p className="mt-2 break-words text-[13px] leading-relaxed text-[#5e5b71]">
              {describeCentaurError(radarResult.reason)}
            </p>
            <p className="mt-2 text-[12.5px] leading-relaxed text-mute">
              CRUX never falls back to fake data. Check that{" "}
              <span className="font-mono text-[11.5px]">CENTAUR_API_KEY</span> is set on the server,
              then retry.
            </p>
            <Link
              href="/radar"
              className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#5b48f5] px-4 py-2.5 text-[13px] font-semibold text-white shadow-hero"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Retry live load
            </Link>
          </div>
        </main>
      </AppShell>
    );
  }

  return (
    <AppShell active="radar" stats={stats}>
      <RadarClient
        initialData={radarResult.value}
        initialAssetId={parseId(sp.asset)}
        initialThesisId={parseId(sp.thesis)}
        initialFilter={parseFilter(sp.filter)}
      />
    </AppShell>
  );
}
