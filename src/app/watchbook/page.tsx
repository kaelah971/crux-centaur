import { CommandBar } from "@/components/CommandBar";
import { WatchbookClient } from "@/components/WatchbookClient";
import { computeLedgerStats, sortTicketsNewestFirst } from "@/lib/ledger";
import { readState } from "@/lib/store";
import type { StoreState } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function WatchbookPage() {
  let state: StoreState = { version: 1, tickets: [], ledger: [], webhookEvents: [] };
  let storeError: string | null = null;
  try {
    state = await readState();
  } catch (err) {
    storeError = err instanceof Error ? err.message : "Could not read the store.";
  }
  const stats = computeLedgerStats(state);
  const tickets = sortTicketsNewestFirst(state.tickets);

  return (
    <div className="min-h-screen">
      <CommandBar active="watchbook" stats={stats} />
      {storeError ? (
        <main className="mx-auto max-w-2xl px-4 py-16">
          <div className="rounded-2xl border border-trap/35 bg-trap/[0.06] p-6">
            <h1 className="font-display text-lg font-semibold text-[#ff93a2]">
              The ticket store could not be read
            </h1>
            <p className="mt-2 break-words text-[13px] text-dim">{storeError}</p>
          </div>
        </main>
      ) : (
        <WatchbookClient initialTickets={tickets} />
      )}
    </div>
  );
}
