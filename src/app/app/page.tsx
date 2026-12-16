import Link from "next/link";
import { AlertTriangle, RefreshCw } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { RadarWorkspace } from "@/components/RadarWorkspace";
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

export default async function AppPage({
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
        <main className="mx-auto max-w-2xl px-4 py-16">
          <div className="rounded-[24px] border border-trap/35 bg-trap/[0.06] p-6">
            <div className="flex items-center gap-2 text-[15px] font-semibold text-[#ff93a2]">
              <AlertTriangle className="h-5 w-5" />
              Centaur data could not be loaded
            </div>
            <p className="mt-2 break-words text-[13px] leading-relaxed text-dim">
              {describeCentaurError(radarResult.reason)}
            </p>
            <p className="mt-2 text-[12px] leading-relaxed text-mute">
              CRUX never falls back to fake data. Check that{" "}
              <span className="font-mono text-[11px]">CENTAUR_API_KEY</span> is set on the server,
              then retry.
            </p>
            <Link
              href="/app"
              className="mt-4 inline-flex items-center gap-2 rounded-full bg-brand px-4 py-2.5 text-[13px] font-semibold text-[#0a0d12] transition hover:bg-[#e2ff90]"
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
      <RadarWorkspace
        initialData={radarResult.value}
        initialAssetId={parseId(sp.asset)}
        initialThesisId={parseId(sp.thesis)}
      />
    </AppShell>
  );
}
