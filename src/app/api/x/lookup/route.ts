// X account lookup backed by Centaur's live trader directory.
// No scraping, no X API key: Centaur already indexes public trader profiles
// (X handle, display name, avatar, audience) plus 30D track record and theses.
// We never fake a profile or bio — a handle not tracked by Centaur returns 404.

import type { NextRequest } from "next/server";
import {
  centaurGet,
  describeCentaurError,
} from "@/lib/centaur";
import { fetchAssetsByIds } from "@/lib/hydrate";
import { jsonError } from "@/lib/http";
import type { ThesisSummary, TraderStatsRow, XLookupResponse, XLookupThesis } from "@/lib/types";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

interface TraderDirectoryRow {
  id: number;
  name: string;
  slug?: string;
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
  value: XLookupResponse;
}
const g = globalThis as unknown as { __cruxXLookupCache?: Map<string, CacheEntry> };
const cache: Map<string, CacheEntry> = (g.__cruxXLookupCache ??= new Map());

function normalizeHandle(raw: string): string | null {
  let value = raw.trim();
  if (!value) return null;
  // Accept "@handle", "handle", or an x.com / twitter.com profile URL.
  const urlMatch = value.match(/^(?:https?:\/\/)?(?:www\.)?(?:x|twitter)\.com\/@?([A-Za-z0-9_]{1,30})\/?$/i);
  if (urlMatch) value = urlMatch[1];
  value = value.replace(/^@+/, "");
  if (!/^[A-Za-z0-9_]{1,30}$/.test(value)) return null;
  return value;
}

export async function GET(req: NextRequest) {
  const raw = req.nextUrl.searchParams.get("handle") ?? "";
  const handle = normalizeHandle(raw);
  if (!handle) {
    return jsonError(
      400,
      "INVALID_HANDLE",
      "Enter a valid X handle (letters, numbers and underscores, up to 30 characters).",
    );
  }
  const cacheKey = handle.toLowerCase();
  const hit = cache.get(cacheKey);
  if (hit && hit.expiresAt > Date.now()) return Response.json(hit.value);

  try {
    const directory = await centaurGet<{ results?: TraderDirectoryRow[] }>(
      "/traders",
      { search: handle, limit: 10 },
      { ttlMs: 300_000 },
    );
    const rows = directory.data.results ?? [];
    const match =
      rows.find(
        (r) =>
          (r.source?.platform ?? "").toUpperCase() === "X" &&
          (r.source?.handle ?? "").toLowerCase() === cacheKey,
      ) ?? null;
    if (!match) {
      return jsonError(
        404,
        "X_ACCOUNT_NOT_TRACKED",
        `@${handle} is not in Centaur's tracked X directory yet. Try another handle, or skip for now.`,
      );
    }

    const traderId = match.id;
    const [statsRes, thesesRes] = await Promise.allSettled([
      centaurGet<{ results?: TraderStatsRow[] }>(
        "/traders/stats",
        { traderIds: String(traderId) },
        { ttlMs: 300_000 },
      ),
      centaurGet<{ theses?: ThesisSummary[] }>(
        "/theses",
        { traderId, limit: 12 },
        { ttlMs: 60_000 },
      ),
    ]);

    let performance: XLookupResponse["performance"] = null;
    let directionBias: string | null = null;
    if (statsRes.status === "fulfilled") {
      const row = (statsRes.value.data.results ?? []).find((r) => r.traderId === traderId);
      const p = row?.summary?.timeBasedPerformances?.["30D"];
      if (p) {
        performance = {
          winRatePct: typeof p.winRatePercentage === "number" ? p.winRatePercentage : null,
          scoredCount: typeof p.positionsCount === "number" ? p.positionsCount : null,
          sampledCount: p.coverage?.sampledPositionsCount ?? null,
          medianReturnPct: typeof p.medianReturnPercentage === "number" ? p.medianReturnPercentage : null,
          sharpeRatio: typeof p.sharpeRatio === "number" ? p.sharpeRatio : null,
        };
      }
      directionBias = row?.summary?.directionBias?.label ?? null;
    }

    let theses: XLookupThesis[] = [];
    if (thesesRes.status === "fulfilled") {
      const rawTheses = (thesesRes.value.data.theses ?? []).slice(0, 12);
      const assetMap = await fetchAssetsByIds(
        rawTheses.map((t) => t.assetId).filter((id): id is number => typeof id === "number"),
      );
      const standing = new Set(["active", "emerging"]);
      theses = rawTheses
        .filter((t) => typeof t.assetId === "number" && !t.end && standing.has(t.status))
        .sort((a, b) => b.importance - a.importance)
        .slice(0, 6)
        .map((t) => {
          const asset = assetMap.get(t.assetId as number);
          return {
            thesisId: t.id,
            assetId: t.assetId as number,
            symbol: asset?.symbol ?? `#${t.assetId}`,
            name: asset?.name ?? "Unknown asset",
            side: t.side,
            title: t.title,
            category: t.category ?? null,
            horizon: t.horizon ?? null,
            backerCount: t.backerCount,
            status: t.status,
          };
        });
    }

    const src = match.source ?? {};
    const value: XLookupResponse = {
      profile: {
        traderId,
        name: src.displayName || match.name,
        handle: src.handle || handle,
        profileUrl: src.profileUrl ?? null,
        avatarUrl: src.avatarUrl ?? match.avatarUrl ?? null,
        followers: typeof src.audienceCount === "number" ? src.audienceCount : null,
        platform: "X",
      },
      performance,
      directionBias,
      theses,
      generatedAt: new Date().toISOString(),
    };

    cache.set(cacheKey, { expiresAt: Date.now() + 300_000, value });
    if (cache.size > 80) {
      const oldest = cache.keys().next().value;
      if (oldest !== undefined) cache.delete(oldest);
    }
    return Response.json(value);
  } catch (err) {
    return jsonError(502, "X_LOOKUP_FAILED", describeCentaurError(err));
  }
}
