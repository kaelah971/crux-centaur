// Durable state store for CRUX tickets, proof ledger and webhook log.
//
// Adapters:
//  - Vercel Blob (private store, production default when BLOB_READ_WRITE_TOKEN is present)
//  - Local JSON file (development / self-hosting; .data/crux-store.json)
//
// A process-local mutex serializes read-modify-write cycles inside one instance.

import "server-only";
import { promises as fs } from "node:fs";
import path from "node:path";
import { get as blobGet, put as blobPut } from "@vercel/blob";
import type { StoreState } from "./types";

const STATE_PATHNAME = "crux/state.json";

export function getStoreDriver(): "blob" | "file" {
  const forced = (process.env.CRUX_STORE_DRIVER ?? "").toLowerCase();
  if (forced === "file") return "file";
  if (forced === "blob") return "blob";
  if (process.env.BLOB_READ_WRITE_TOKEN) return "blob";
  return "file";
}

function localPath(): string {
  return process.env.CRUX_STORE_PATH || path.join(process.cwd(), ".data", "crux-store.json");
}

function emptyState(): StoreState {
  return { version: 1, tickets: [], ledger: [], webhookEvents: [] };
}

function normalizeState(raw: unknown): StoreState {
  const r = (raw && typeof raw === "object" ? raw : {}) as Partial<StoreState>;
  return {
    version: 1,
    tickets: Array.isArray(r.tickets) ? r.tickets : [],
    ledger: Array.isArray(r.ledger) ? r.ledger : [],
    webhookEvents: Array.isArray(r.webhookEvents) ? r.webhookEvents : [],
    alerts: Array.isArray(r.alerts) ? r.alerts : [],
  };
}

const g = globalThis as unknown as { __cruxStoreQueue?: Promise<unknown> };

function withLock<T>(fn: () => Promise<T>): Promise<T> {
  const previous = g.__cruxStoreQueue ?? Promise.resolve();
  const next = previous.then(fn, fn);
  g.__cruxStoreQueue = next.then(
    () => undefined,
    () => undefined,
  );
  return next;
}

async function loadState(): Promise<StoreState> {
  if (getStoreDriver() === "blob") {
    try {
      const res = await blobGet(STATE_PATHNAME, { access: "private", useCache: false });
      if (!res) return emptyState();
      const text = await new Response(res.stream).text();
      if (!text) return emptyState();
      return normalizeState(JSON.parse(text));
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      if (/not.?found|404|does not exist/i.test(message)) return emptyState();
      throw err;
    }
  }

  try {
    const text = await fs.readFile(localPath(), "utf8");
    return normalizeState(JSON.parse(text));
  } catch (err) {
    const code = (err as NodeJS.ErrnoException)?.code;
    if (code === "ENOENT") return emptyState();
    throw err;
  }
}

async function saveState(state: StoreState): Promise<void> {
  if (getStoreDriver() === "blob") {
    await blobPut(STATE_PATHNAME, JSON.stringify(state, null, 2), {
      access: "private",
      addRandomSuffix: false,
      allowOverwrite: true,
      contentType: "application/json",
    });
    return;
  }
  const filePath = localPath();
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await fs.writeFile(filePath, JSON.stringify(state, null, 2), "utf8");
}

/** Read a consistent snapshot of the store. */
export function readState(): Promise<StoreState> {
  return withLock(() => loadState());
}

/**
 * Read-modify-write under the process mutex. The mutator receives the loaded state,
 * may mutate it in place, and its return value is passed back to the caller.
 */
export function mutateState<T>(mutator: (state: StoreState) => Promise<T> | T): Promise<T> {
  return withLock(async () => {
    const state = await loadState();
    const result = await mutator(state);
    await saveState(state);
    return result;
  });
}

/** Reset to an empty store (used by maintenance scripts only). */
export function resetState(): Promise<void> {
  return withLock(() => saveState(emptyState()));
}
