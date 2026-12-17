import { PortfolioClient, type PortfolioTab } from "@/components/app/PortfolioClient";
import { buildFeedTheses, buildSearchAssets } from "@/lib/feed";
import { buildGraveyard, buildRadarData } from "@/lib/hydrate";
import { computeLedgerStats, sortLedgerNewestFirst, sortTicketsNewestFirst } from "@/lib/ledger";
import { readState } from "@/lib/store";
import { getWebhookStatus } from "@/lib/webhook-status";
import type { LedgerPageData, StoreState, WebhookStatus } from "@/lib/types";

export const dynamic = "force-dynamic";

const VALID_TABS: PortfolioTab[] = [
  "paper",
  "holdings",
  "track",
  "replay",
  "watchlist",
  "rules",
  "ledger",
];

export default async function PortfolioPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const rawTab = (Array.isArray(sp.tab) ? sp.tab[0] : sp.tab)?.toLowerCase() ?? "";
  const initialTab: PortfolioTab = (VALID_TABS as string[]).includes(rawTab)
    ? (rawTab as PortfolioTab)
    : "paper";
  const rawSymbol = (Array.isArray(sp.symbol) ? sp.symbol[0] : sp.symbol) ?? "";
  const initialSymbol = rawSymbol
    .trim()
    .replace(/^\$/, "")
    .toUpperCase()
    .replace(/[^A-Z0-9.^=-]/g, "")
    .slice(0, 16);

  const [stateRes, graveRes, webhookRes, radarRes] = await Promise.allSettled([
    readState(),
    buildGraveyard(9),
    getWebhookStatus(),
    buildRadarData(),
  ]);

  const state: StoreState =
    stateRes.status === "fulfilled"
      ? stateRes.value
      : { version: 1, tickets: [], ledger: [], webhookEvents: [] };
  const graveyard =
    graveRes.status === "fulfilled" ? graveRes.value : { items: [], error: "Ended-theses read failed." };
  const webhook: WebhookStatus =
    webhookRes.status === "fulfilled"
      ? webhookRes.value
      : {
          available: false,
          code: "ERROR",
          message: "Could not read webhook status.",
          receiverConfigured: false,
          endpoints: [],
          events: [],
        };

  const ledgerData: LedgerPageData = {
    entries: sortLedgerNewestFirst(state.ledger),
    tickets: state.tickets,
    stats: computeLedgerStats(state),
    graveyard: graveyard.items,
    graveyardError: graveyard.error,
    webhook,
  };

  const radar = radarRes.status === "fulfilled" ? radarRes.value : null;
  const radarError =
    radarRes.status === "rejected"
      ? "Live radar is temporarily unavailable."
      : radar && radar.items.length === 0 && radar.degraded.length > 0
        ? "Live radar is temporarily degraded."
        : null;

  const theses = radar ? buildFeedTheses(radar) : [];
  const assets = radar ? buildSearchAssets(radar) : [];
  const tickets = sortTicketsNewestFirst(state.tickets);
  const nowIso = new Date().toISOString();

  return (
    <PortfolioClient
      key={initialTab}
      ledgerData={ledgerData}
      tickets={tickets}
      theses={theses}
      assets={assets}
      initialTab={initialTab}
      initialSymbol={initialSymbol}
      nowIso={nowIso}
      radarError={radarError}
    />
  );
}
