import Link from "next/link";
import { AlertTriangle, RefreshCw } from "lucide-react";
import { HomeClient } from "@/components/app/HomeClient";
import { summarizePositions } from "@/lib/book-engine";
import { describeCentaurError } from "@/lib/centaur";
import {
  buildFeedTheses,
  buildHomePulse,
  buildMarketStats,
  buildTopTraps,
  type FeedThesis,
} from "@/lib/feed";
import { buildRadarData, fetchOpenPositions } from "@/lib/hydrate";
import { computeLedgerStats } from "@/lib/ledger";
import { readState } from "@/lib/store";
import type { AssetPositionSummary, StoreState } from "@/lib/types";

export const dynamic = "force-dynamic";

const EMPTY_STATE: StoreState = { version: 1, tickets: [], ledger: [], webhookEvents: [] };

export default async function AppHomePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const rawTab = (Array.isArray(sp.tab) ? sp.tab[0] : sp.tab)?.toLowerCase() ?? "";
  const initialTab = (["overview", "replay", "recap", "today"] as const).includes(
    rawTab as "overview" | "replay" | "recap" | "today",
  )
    ? (rawTab as "overview" | "replay" | "recap" | "today")
    : "overview";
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
          <div className="flex items-center gap-2.5 text-[15px] font-semibold text-[#d23c50]">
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
            className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#5b48f5] px-4 py-2.5 text-[13px] font-semibold text-white"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Retry live load
          </Link>
        </div>
      </main>
    );
  }

  const state: StoreState = stateResult.status === "fulfilled" ? stateResult.value : EMPTY_STATE;
  const stats = computeLedgerStats(state);
  const pulse = buildHomePulse(radar);
  const theses = buildFeedTheses(radar);
  const marketStats = buildMarketStats(radar);
  const topTraps = buildTopTraps(radar, 6);

  // Today's featured Trade Card: freshest live directional thesis with a written wrong-if,
  // hydrated with live open-interest rows so the card never shows a placeholder.
  const liveStandard = theses
    .filter(
      ({ thesis }) =>
        thesis.kind === "standard" &&
        (thesis.side === "long" || thesis.side === "short") &&
        !thesis.end &&
        (thesis.status === "active" || thesis.status === "emerging") &&
        Boolean((thesis.wrongIf ?? "").trim()),
    )
    .sort((a, b) => {
      const ta = new Date(a.thesis.lastSupportAt ?? a.thesis.firstVoicedAt ?? 0).getTime();
      const tb = new Date(b.thesis.lastSupportAt ?? b.thesis.firstVoicedAt ?? 0).getTime();
      if (tb !== ta) return tb - ta;
      return b.thesis.importance - a.thesis.importance;
    });
  const todayTrade: FeedThesis | null = liveStandard[0] ?? theses[0] ?? null;
  let todayPositions: AssetPositionSummary | null = null;
  if (todayTrade) {
    try {
      const pr = await fetchOpenPositions([todayTrade.asset.id], 200);
      if (pr) {
        todayPositions = summarizePositions(
          todayTrade.asset.id,
          pr.data.results ?? [],
          Boolean(pr.data.meta?.hasMore),
        );
      }
    } catch {
      todayPositions = null;
    }
  }

  const heroItem =
    radar.items.find((i) => i.asset.symbol.toUpperCase() === "SP500") ??
    radar.items.find((i) => i.asset.symbol.toUpperCase() === "BTC") ??
    radar.items[0] ??
    null;
  const hero = heroItem
    ? {
        assetId: heroItem.asset.id,
        symbol: heroItem.asset.symbol,
        name: heroItem.asset.name,
        refEntry: heroItem.signals.crowdFade?.averageEntry ?? null,
      }
    : { assetId: 1, symbol: "BTC", name: "Bitcoin", refEntry: null };

  return (
    <HomeClient
      pulse={pulse}
      theses={theses}
      marketStats={marketStats}
      topTraps={topTraps}
      stats={{
        trapsBlocked: stats.trapsBlocked,
        ticketsArmed: stats.ticketsArmed,
        overrides: stats.overrides,
        killSwitchesFired: stats.killSwitchesFired,
        activeTickets: stats.activeTickets,
      }}
      nowIso={new Date().toISOString()}
      initialName="Explorer"
      hero={hero}
      todayTrade={todayTrade}
      todayPositions={todayPositions}
      initialTab={initialTab}
    />
  );
}
