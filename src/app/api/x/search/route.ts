// Lightweight X trader search for the Search tab. Returns tracked X profiles from
// Centaur's live trader directory. Selecting one opens the full profile lookup
// (30D track record + backed theses) through /api/x/lookup.

import type { NextRequest } from "next/server";
import { centaurGet, describeCentaurError } from "@/lib/centaur";
import { jsonError } from "@/lib/http";
import type { XProfileSummary } from "@/lib/types";

export const dynamic = "force-dynamic";

interface TraderDirectoryRow {
  id: number;
  name: string;
  avatarUrl?: string | null;
  source?: {
    platform?: string;
    handle?: string | null;
    displayName?: string | null;
    avatarUrl?: string | null;
    profileUrl?: string | null;
    audienceCount?: number | null;
  } | null;
}

interface CacheEntry {
  expiresAt: number;
  value: { query: string; results: XProfileSummary[] };
}
const g = globalThis as unknown as { __cruxXSearchCache?: Map<string, CacheEntry> };
const cache: Map<string, CacheEntry> = (g.__cruxXSearchCache ??= new Map());

export async function GET(req: NextRequest) {
  const raw = (req.nextUrl.searchParams.get("q") ?? "").trim().replace(/^@+/, "");
  const query = raw.replace(/[^A-Za-z0-9_ .-]/g, "").slice(0, 40);
  if (query.length < 1) {
    return Response.json({ query: "", results: [] });
  }
  const key = query.toLowerCase();
  const hit = cache.get(key);
  if (hit && hit.expiresAt > Date.now()) return Response.json(hit.value);

  try {
    const directory = await centaurGet<{ results?: TraderDirectoryRow[] }>(
      "/traders",
      { search: query, limit: 12 },
      { ttlMs: 300_000 },
    );
    const results: XProfileSummary[] = (directory.data.results ?? [])
      .filter((r) => (r.source?.platform ?? "").toUpperCase() === "X" && r.source?.handle)
      .slice(0, 6)
      .map((r) => ({
        traderId: r.id,
        name: r.source?.displayName || r.name,
        handle: r.source?.handle ?? "",
        profileUrl: r.source?.profileUrl ?? null,
        avatarUrl: r.source?.avatarUrl ?? r.avatarUrl ?? null,
        followers: typeof r.source?.audienceCount === "number" ? r.source.audienceCount : null,
        platform: "X",
      }));
    const value = { query, results };
    cache.set(key, { expiresAt: Date.now() + 300_000, value });
    if (cache.size > 80) {
      const oldest = cache.keys().next().value;
      if (oldest !== undefined) cache.delete(oldest);
    }
    return Response.json(value);
  } catch (err) {
    return jsonError(502, "X_SEARCH_FAILED", describeCentaurError(err));
  }
}
