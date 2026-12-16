import Link from "next/link";
import { AlertTriangle, RefreshCw } from "lucide-react";
import { HomeClient } from "@/components/app/HomeClient";
import { describeCentaurError } from "@/lib/centaur";
import {
  buildCategoryBars,
  buildFeedTheses,
  buildHomePulse,
  buildMarketStats,
  buildTopTraps,
} from "@/lib/feed";
import { buildRadarData } from "@/lib/hydrate";
import { computeLedgerStats, sortTicketsNewestFirst } from "@/lib/ledger";
import { readState } from "@/lib/store";
import type { PaperTicketLite, StoreState } from "@/lib/types";

export const dynamic = "force-dynamic";

const EMPTY_STATE: StoreState = { version: 1, tickets: [], ledger: [], webhookEvents: [] };

export default async function AppHomePage() {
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
            Centaur data could not be loaded
          </div>
          <p className="mt-2 break-words text-[13px] leading-relaxed text-dim">
            {describeCentaurError(err)}
          </p>
          <p className="mt-2 text-[12.5px] leading-relaxed text-mute">
            CRUX never falls back to fake data. Check that{" "}
            <span className="font-mono text-[11.5px]">CENTAUR_API_KEY</span> is set on the server,
            then retry.
          </p>
          <Link
            href="/app"
            className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#f2ede3] px-4 py-2.5 text-[13px] font-semibold text-[#111112]"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Retry live load
          </Link>
        </div>
      </main>
    );
  }

  const state: StoreState = stateResult.status === "fulfilled" ? stateResult.value : EMPTY_STATE;
  const stats = computeLedgerStats(state);
  const tickets: PaperTicketLite[] = sortTicketsNewestFirst(state.tickets)
    .slice(0, 3)
    .map((t) => ({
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

  const pulse = buildHomePulse(radar);
  const themes = buildCategoryBars(radar.theses);
  const theses = buildFeedTheses(radar);
  const marketStats = buildMarketStats(radar);
  const topTraps = buildTopTraps(radar, 6);
  const nowIso = new Date().toISOString();

  return (
    <HomeClient
      pulse={pulse}
      themes={themes}
      theses={theses}
      marketStats={marketStats}
      topTraps={topTraps}
      tickets={tickets}
      stats={{
        trapsBlocked: stats.trapsBlocked,
        ticketsArmed: stats.ticketsArmed,
        overrides: stats.overrides,
        killSwitchesFired: stats.killSwitchesFired,
        activeTickets: stats.activeTickets,
      }}
      nowIso={nowIso}
      initialName="Explorer"
    />
  );
}
