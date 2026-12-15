import { CommandBar } from "@/components/CommandBar";
import { LedgerClient } from "@/components/LedgerClient";
import { buildGraveyard } from "@/lib/hydrate";
import { computeLedgerStats, sortLedgerNewestFirst } from "@/lib/ledger";
import { readState } from "@/lib/store";
import { getWebhookStatus } from "@/lib/webhook-status";
import type { LedgerPageData, StoreState, WebhookStatus } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function LedgerPage() {
  const [stateRes, graveRes, webhookRes] = await Promise.allSettled([
    readState(),
    buildGraveyard(9),
    getWebhookStatus(),
  ]);

  const state: StoreState =
    stateRes.status === "fulfilled"
      ? stateRes.value
      : { version: 1, tickets: [], ledger: [], webhookEvents: [] };
  const graveyard =
    graveRes.status === "fulfilled"
      ? graveRes.value
      : { items: [], error: "Graveyard read failed." };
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

  const stats = computeLedgerStats(state);
  const data: LedgerPageData = {
    entries: sortLedgerNewestFirst(state.ledger),
    tickets: state.tickets,
    stats,
    graveyard: graveyard.items,
    graveyardError: graveyard.error,
    webhook,
  };

  return (
    <div className="min-h-screen">
      <CommandBar active="ledger" stats={stats} />
      <LedgerClient data={data} />
    </div>
  );
}
