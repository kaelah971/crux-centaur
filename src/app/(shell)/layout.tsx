import type { ReactNode } from "react";
import { AppShell } from "@/components/AppShell";
import { computeLedgerStats } from "@/lib/ledger";
import { readState } from "@/lib/store";
import type { StoreState } from "@/lib/types";

export const dynamic = "force-dynamic";

const EMPTY: StoreState = { version: 1, tickets: [], ledger: [], webhookEvents: [] };

export default async function ShellLayout({ children }: { children: ReactNode }) {
  let state: StoreState = EMPTY;
  try {
    state = await readState();
  } catch {
    state = EMPTY;
  }
  return <AppShell stats={computeLedgerStats(state)}>{children}</AppShell>;
}
