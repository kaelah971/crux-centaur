// Pure helpers for the tracked-trader directory used by Trader replay.
// Merges Centaur /traders (X directory) with /traders/rankings (activity + rank),
// sorts, searches and selects the quick-pick list. No network or React imports.

import type { TrackedTraderEntry } from "./types";

export interface RawDirectoryTrader {
  id: number;
  name?: string | null;
  source?: {
    platform?: string | null;
    handle?: string | null;
    displayName?: string | null;
    profileUrl?: string | null;
    audienceCount?: number | null;
  } | null;
}

export interface RawTraderRanking {
  traderId: number;
  rank?: number | null;
  positionCount?: number | null;
}

/** Familiar replay handles first, then the most active tracked accounts fill the quick picks. */
export const FEATURED_HANDLES = [
  "KillaXBT",
  "aleabitoreddit",
  "CryptoMichNL",
  "DonAlt",
  "MoonOverlord",
  "awilkinson",
] as const;
export const FEATURED_LIMIT = 12;

function cleanHandle(raw: string): string {
  return raw.trim().replace(/^@+/, "").replace(/[^A-Za-z0-9_]/g, "").slice(0, 30);
}

function compareTraders(a: TrackedTraderEntry, b: TrackedTraderEntry): number {
  const aCalls = a.calls ?? -1;
  const bCalls = b.calls ?? -1;
  if (aCalls !== bCalls) return bCalls - aCalls;
  const aRank = a.rank ?? Number.MAX_SAFE_INTEGER;
  const bRank = b.rank ?? Number.MAX_SAFE_INTEGER;
  if (aRank !== bRank) return aRank - bRank;
  const aAudience = a.audienceCount ?? -1;
  const bAudience = b.audienceCount ?? -1;
  if (aAudience !== bAudience) return bAudience - aAudience;
  return a.handle.toLowerCase().localeCompare(b.handle.toLowerCase());
}

export function buildTraderCatalog(
  rows: RawDirectoryTrader[],
  rankings: RawTraderRanking[],
): { total: number; traders: TrackedTraderEntry[]; featured: TrackedTraderEntry[] } {
  const rankingById = new Map<number, RawTraderRanking>();
  for (const row of rankings) {
    if (row && typeof row.traderId === "number") rankingById.set(row.traderId, row);
  }
  const seen = new Set<string>();
  const traders: TrackedTraderEntry[] = [];
  for (const row of rows) {
    const handle = cleanHandle(String(row?.source?.handle ?? ""));
    if (!handle) continue;
    const key = handle.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    const ranking = rankingById.get(row.id);
    traders.push({
      traderId: row.id,
      handle,
      name: row.source?.displayName || row.name || handle,
      audienceCount:
        typeof row.source?.audienceCount === "number" && Number.isFinite(row.source.audienceCount)
          ? row.source.audienceCount
          : null,
      profileUrl: row.source?.profileUrl ?? null,
      rank: typeof ranking?.rank === "number" ? ranking.rank : null,
      calls: typeof ranking?.positionCount === "number" ? ranking.positionCount : null,
    });
  }
  traders.sort(compareTraders);

  const byHandle = new Map(traders.map((t) => [t.handle.toLowerCase(), t]));
  const featured: TrackedTraderEntry[] = [];
  const picked = new Set<string>();
  for (const handle of FEATURED_HANDLES) {
    const hit = byHandle.get(handle.toLowerCase());
    if (!hit) continue;
    featured.push(hit);
    picked.add(hit.handle.toLowerCase());
  }
  const mostActive = traders
    .filter((t) => t.rank != null && !picked.has(t.handle.toLowerCase()))
    .sort((a, b) => (a.rank ?? Number.MAX_SAFE_INTEGER) - (b.rank ?? Number.MAX_SAFE_INTEGER));
  for (const trader of mostActive) {
    if (featured.length >= FEATURED_LIMIT) break;
    featured.push(trader);
    picked.add(trader.handle.toLowerCase());
  }
  return { total: traders.length, traders, featured };
}

/** Case-insensitive search across @handle and display name. Leading @ is ignored. */
export function searchTraders(traders: TrackedTraderEntry[], query: string): TrackedTraderEntry[] {
  const q = query.trim().replace(/^@+/, "").toLowerCase();
  if (!q) return traders;
  return traders.filter(
    (t) => t.handle.toLowerCase().includes(q) || t.name.toLowerCase().includes(q),
  );
}
