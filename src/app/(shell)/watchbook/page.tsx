import { WatchbookClient } from "@/components/WatchbookClient";
import { sortTicketsNewestFirst } from "@/lib/ledger";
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
  const tickets = sortTicketsNewestFirst(state.tickets);

  if (storeError) {
    return (
      <main className="mx-auto max-w-2xl px-4 py-16">
        <div className="rounded-[24px] bg-white p-6 shadow-soft">
          <h1 className="font-display text-lg font-semibold text-[#dc2f55]">
            The ticket store could not be read
          </h1>
          <p className="mt-2 break-words text-[13px] text-[#5e5b71]">{storeError}</p>
        </div>
      </main>
    );
  }
  return <WatchbookClient initialTickets={tickets} />;
}
