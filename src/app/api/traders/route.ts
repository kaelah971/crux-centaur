// Tracked trader directory for Trader replay.
// Reads every X account in Centaur's /traders directory (cursor-paged), merges the top
// /traders/rankings activity list (rank + positionCount), then serves the full searchable
// catalog, a 12-handle quick-pick list and server-side search. Cached in memory for 5 min.

import type { NextRequest } from "next/server";
import { centaurGet, describeCentaurError } from "@/lib/centaur";
import { jsonError } from "@/lib/http";
import {
  buildTraderCatalog,
  searchTraders,
  type RawDirectoryTrader,
  type RawTraderRanking,
} from "@/lib/trader-catalog";
import type { TrackedTraderCatalog } from "@/lib/types";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

interface CacheEntry {
  expiresAt: number;
  catalog: Omit<TrackedTraderCatalog, "matched" | "traders" | "generatedAt"> & {
    traders: TrackedTraderCatalog["traders"];
  };
}
const g = globalThis as unknown as { __cruxTraderCatalogCache?: CacheEntry | null };
const CACHE_TTL_MS = 300_000;

async function loadCatalog(): Promise<CacheEntry["catalog"]> {
  const hit = g.__cruxTraderCatalogCache;
  if (hit && hit.expiresAt > Date.now()) return hit.catalog;

  const rows: RawDirectoryTrader[] = [];
  let cursor = "";
  for (let page = 0; page < 12; page += 1) {
    const res = await centaurGet<{
      results?: RawDirectoryTrader[];
      meta?: { hasMore?: boolean; nextCursor?: string | null };
    }>(
      "/traders",
      { sourcePlatforms: "X", limit: 100, cursor: cursor || undefined },
      { ttlMs: 300_000 },
    );
    const batch = res.data?.results ?? [];
    rows.push(...batch);
    const meta = res.data?.meta;
    if (!batch.length || !meta?.hasMore || !meta.nextCursor) break;
    cursor = meta.nextCursor;
  }

  let rankings: RawTraderRanking[] = [];
  try {
    const ranked = await centaurGet<{ results?: RawTraderRanking[] }>(
      "/traders/rankings",
      { limit: 50 },
      { ttlMs: 300_000 },
    );
    rankings = ranked.data?.results ?? [];
  } catch {
    // Activity annotation is optional; the full directory still works without it.
    rankings = [];
  }

  const built = buildTraderCatalog(rows, rankings);
  const catalog: CacheEntry["catalog"] = {
    total: built.total,
    featured: built.featured,
    traders: built.traders,
    source: "Centaur API v2 · /traders (X) + /traders/rankings",
  };
  g.__cruxTraderCatalogCache = { expiresAt: Date.now() + CACHE_TTL_MS, catalog };
  return catalog;
}

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const search = (sp.get("search") ?? "").trim().slice(0, 60);
  const rawLimit = Number(sp.get("limit") ?? 500);
  const limit = Number.isFinite(rawLimit)
    ? Math.min(500, Math.max(1, Math.round(rawLimit)))
    : 500;

  try {
    const catalog = await loadCatalog();
    const matched = searchTraders(catalog.traders, search);
    const body: TrackedTraderCatalog = {
      total: catalog.total,
      matched: matched.length,
      featured: catalog.featured,
      traders: matched.slice(0, limit),
      source: catalog.source,
      generatedAt: new Date().toISOString(),
    };
    return Response.json(body);
  } catch (err) {
    return jsonError(502, "TRADERS_UNAVAILABLE", describeCentaurError(err));
  }
}
