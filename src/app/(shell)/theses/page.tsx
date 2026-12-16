import Link from "next/link";
import { AlertTriangle, RefreshCw } from "lucide-react";
import { ThesesClient } from "@/components/app/ThesesClient";
import { describeCentaurError } from "@/lib/centaur";
import { buildFeedTheses } from "@/lib/feed";
import { buildRadarData } from "@/lib/hydrate";
import { sortTicketsNewestFirst } from "@/lib/ledger";
import { readState } from "@/lib/store";
import type { PaperTicketLite, StoreState } from "@/lib/types";

export const dynamic = "force-dynamic";

const EMPTY_STATE: StoreState = { version: 1, tickets: [], ledger: [], webhookEvents: [] };
const MY_TABS = ["all", "saved", "created", "following", "paper", "archived"] as const;
type MyTab = (typeof MY_TABS)[number];

function first(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value) ?? "";
}

export default async function ThesesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const [radarResult, stateResult] = await Promise.allSettled([buildRadarData(), readState()]);
  let radar;
  try {
    if (radarResult.status !== "fulfilled") throw radarResult.reason;
    radar = radarResult.value;
    if (radar.items.length === 0 && radar.theses.length === 0 && radar.degraded.length > 0) {
      throw new Error(radar.degraded.map((d) => `${d.source}: ${d.message}`).join(" · "));
    }
  } catch (err) {
    return (
      <main className="mx-auto max-w-xl px-4 py-12 sm:px-6">
        <div className="rounded-[28px] border border-line bg-panel p-6">
          <div className="flex items-center gap-2.5 text-[15px] font-semibold text-[#ff9c96]">
            <AlertTriangle className="h-5 w-5" />
            Live theses could not be loaded
          </div>
          <p className="mt-2 break-words text-[13px] leading-relaxed text-dim">
            {describeCentaurError(err)}
          </p>
          <p className="mt-2 text-[12.5px] leading-relaxed text-mute">
            CRUX never falls back to fake theses. Check the server&apos;s Centaur key and retry.
          </p>
          <Link
            href="/theses"
            className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#f2ede3] px-4 py-2.5 text-[13px] font-semibold text-[#111112]"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Retry live load
          </Link>
        </div>
      </main>
    );
  }

  const state: StoreState = stateResult.status === "fulfilled" ? stateResult.value : EMPTY_STATE;
  const tickets: PaperTicketLite[] = sortTicketsNewestFirst(state.tickets).map((t) => ({
    id: t.id,
    thesisId: t.thesisId,
    assetId: t.assetId,
    assetSymbol: t.assetSymbol,
    direction: t.direction,
    status: t.status,
    createdAt: t.createdAt,
    thesisTitle: t.thesisTitle,
    wrongIf: t.wrongIf,
  }));

  const theses = buildFeedTheses(radar);
  const nowIso = new Date().toISOString();
  const view = first(sp.view).toLowerCase() === "my" ? "my" : "discover";
  const rawTab = first(sp.tab).toLowerCase();
  const initialMyTab: MyTab = (MY_TABS as readonly string[]).includes(rawTab) ? (rawTab as MyTab) : "all";
  const initialQuery = first(sp.q).slice(0, 120);

  return (
    <ThesesClient
      theses={theses}
      tickets={tickets}
      nowIso={nowIso}
      initialQuery={initialQuery}
      initialView={view}
      initialMyTab={initialMyTab}
    />
  );
}
