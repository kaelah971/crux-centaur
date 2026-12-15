// Dev/maintenance script: inspect or reset the CRUX store.
// Usage:
//   node --env-file=.env.local --conditions=react-server --import tsx scripts/init-state.mts
//   node --env-file=.env.local --conditions=react-server --import tsx scripts/init-state.mts --reset
import { getStoreDriver, readState, resetState } from "../src/lib/store";

const driver = getStoreDriver();
const reset = process.argv.includes("--reset");
if (reset) {
  await resetState();
  console.log(`[store:${driver}] reset to empty state`);
}
const state = await readState();
console.log(
  `[store:${driver}] tickets=${state.tickets.length} ledger=${state.ledger.length} webhookEvents=${state.webhookEvents.length}`,
);
