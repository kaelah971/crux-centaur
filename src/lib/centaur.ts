// Server-only Centaur API v2 client.
// Base URL: https://api.centaur.io/v2 · Auth: x-api-key
// The key is read from process.env.CENTAUR_API_KEY and never leaves the server.

import "server-only";

export class CentaurApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly requestId: string | null;
  readonly retryAfter: number | null;

  constructor(params: {
    message: string;
    status: number;
    code?: string;
    requestId?: string | null;
    retryAfter?: number | null;
  }) {
    super(params.message);
    this.name = "CentaurApiError";
    this.status = params.status;
    this.code = params.code ?? "CENTAUR_API_ERROR";
    this.requestId = params.requestId ?? null;
    this.retryAfter = params.retryAfter ?? null;
  }
}

export type QueryValue = string | number | boolean | undefined | null;

export interface CentaurResult<T> {
  data: T;
  requestId: string | null;
}

interface CacheEntry {
  expiresAt: number;
  value: CentaurResult<unknown>;
}

// Short in-memory TTL cache. Protects the API allowance from rapid UI clicks and
// repeated hydrations. Detail reads used for kill-switch checks pass noCache.
const globalCache = globalThis as unknown as { __cruxCentaurCache?: Map<string, CacheEntry> };
const cache: Map<string, CacheEntry> = (globalCache.__cruxCentaurCache ??= new Map());

export function getCentaurKey(): string {
  return (process.env.CENTAUR_API_KEY ?? "").trim();
}

export function hasCentaurKey(): boolean {
  return getCentaurKey().length > 0;
}

export async function centaurGet<T>(
  path: string,
  query: Record<string, QueryValue> = {},
  options: { noCache?: boolean; ttlMs?: number; timeoutMs?: number } = {},
): Promise<CentaurResult<T>> {
  const apiKey = getCentaurKey();
  if (!apiKey) {
    throw new CentaurApiError({
      message: "Missing CENTAUR_API_KEY on the server. Add it to .env.local or Vercel environment variables.",
      status: 500,
      code: "MISSING_API_KEY",
    });
  }

  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`https://api.centaur.io/v2${cleanPath}`);
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") continue;
    url.searchParams.set(key, String(value));
  }

  const cacheKey = url.toString();
  const ttlMs = options.ttlMs ?? 15_000;
  if (!options.noCache) {
    const hit = cache.get(cacheKey);
    if (hit && hit.expiresAt > Date.now()) {
      return hit.value as CentaurResult<T>;
    }
  }

  // Cached reads also populate Vercel's shared Data Cache (`next.revalidate`), so a cold
  // lambda or a different region does not have to re-fetch every Centaur view on each nav.
  const init: RequestInit & { next?: { revalidate?: number } } = {
    headers: { "x-api-key": apiKey, accept: "application/json" },
    redirect: "error",
    signal: AbortSignal.timeout(options.timeoutMs ?? 15_000),
  };
  if (options.noCache) {
    init.cache = "no-store";
  } else {
    init.next = { revalidate: Math.max(1, Math.round(ttlMs / 1000)) };
  }

  let res: Response;
  try {
    res = await fetch(url, init);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Network error";
    throw new CentaurApiError({
      message: `Could not reach Centaur: ${message}`,
      status: 504,
      code: "CENTAUR_UNREACHABLE",
    });
  }

  const text = await res.text();
  let body: Record<string, unknown> | null = null;
  try {
    body = text ? (JSON.parse(text) as Record<string, unknown>) : null;
  } catch {
    body = null;
  }

  const requestId =
    (typeof body?.requestId === "string" ? body.requestId : null) ??
    res.headers.get("x-request-id") ??
    null;

  if (!res.ok || body?.success !== true) {
    const errObj = (body?.error && typeof body.error === "object" ? body.error : {}) as Record<
      string,
      unknown
    >;
    const retryAfterHeader = res.headers.get("retry-after");
    const retryAfterNum = retryAfterHeader ? Number(retryAfterHeader) : null;
    throw new CentaurApiError({
      message:
        typeof errObj.message === "string"
          ? errObj.message
          : `Centaur returned HTTP ${res.status}.`,
      status: res.status,
      code: typeof errObj.code === "string" ? errObj.code : `HTTP_${res.status}`,
      requestId,
      retryAfter: Number.isFinite(retryAfterNum) ? retryAfterNum : null,
    });
  }

  const result: CentaurResult<T> = { data: body.data as T, requestId };
  if (!options.noCache) {
    cache.set(cacheKey, { expiresAt: Date.now() + ttlMs, value: result });
    // Bound the cache so long-lived lambda instances stay small.
    if (cache.size > 200) {
      const oldest = cache.keys().next().value;
      if (oldest !== undefined) cache.delete(oldest);
    }
  }
  return result;
}

export function clearCentaurCache(): void {
  cache.clear();
}

export function describeCentaurError(err: unknown): string {
  if (err instanceof CentaurApiError) {
    return `${err.code} (HTTP ${err.status})${err.requestId ? ` · req ${err.requestId}` : ""}: ${err.message}`;
  }
  return err instanceof Error ? err.message : "Unexpected error";
}
