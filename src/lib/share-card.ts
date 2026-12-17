// Client-safe share-card helpers: share URLs, PNG card URLs, X captions and intent links.
// Pure functions so caption length / encoding are unit-tested.

import { truncate } from "./format";

/** Clean free-text belief for use in share URLs and cards (no control chars, capped at 110 chars). */
export function sanitizeBelief(raw: unknown): string {
  if (typeof raw !== "string") return "";
  return raw.replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 110);
}

/** Public share page path for a live thesis (optionally with the sharer's belief sentence). */
export function thesisSharePath(thesisId: number, assetId: number, belief?: string | null): string {
  const b = sanitizeBelief(belief ?? "");
  return `/thesis/${thesisId}?a=${assetId}${b ? `&b=${encodeURIComponent(b)}` : ""}`;
}

/** PNG card endpoint URL (1200×630). Add download=true for a Content-Disposition attachment. */
export function thesisCardApiUrl(
  thesisId: number,
  assetId: number,
  opts: { belief?: string | null; download?: boolean } = {},
): string {
  const b = sanitizeBelief(opts.belief ?? "");
  const sp = new URLSearchParams({ a: String(assetId) });
  if (b) sp.set("b", b);
  if (opts.download) sp.set("download", "1");
  return `/api/thesis-card/${thesisId}?${sp.toString()}`;
}

/**
 * Prefilled X caption for a thesis — plain English, includes the invalidation rule and credits Centaur.
 * Stay ≤ 250 characters so caption + t.co link (23) fits a standard 280-character post.
 */
export function buildShareCaption(input: {
  symbol: string;
  side: string;
  title: string;
  wrongIf?: string | null;
  belief?: string | null;
}): string {
  const belief = sanitizeBelief(input.belief ?? "");
  const side = String(input.side).toLowerCase() === "short" ? "SHORT" : "LONG";
  const symbol = String(input.symbol || "").trim().toUpperCase().replace(/^\$/, "").slice(0, 12);
  const title = (input.title ?? "").trim();
  const wrong = (input.wrongIf ?? "").trim();
  const prefix = `${side} ${symbol}: `;
  const beliefLine = belief ? `My take: "${truncate(belief, 52)}"\n` : "";
  const footer = "\n\nvia CRUX · live @centaur_io data";

  const compose = (titleLen: number, wrongLen: number): string => {
    let body = `${beliefLine}${prefix}${truncate(title, titleLen)}`;
    if (wrong) body += `\nInvalidated if: ${truncate(wrong, wrongLen)}`;
    return `${body}${footer}`;
  };

  let tLen = 78;
  let wLen = wrong ? 60 : 0;
  let body = compose(tLen, wLen);
  const LIMIT = 250;
  for (let i = 0; i < 30 && body.length > LIMIT && wLen > 22; i++) {
    wLen -= 2;
    body = compose(tLen, wLen);
  }
  for (let i = 0; i < 40 && body.length > LIMIT && tLen > 20; i++) {
    tLen -= 2;
    body = compose(tLen, wLen);
  }
  return body;
}

/** X (Twitter) web intent URL with both the caption and the share link. */
export function buildXIntentUrl(caption: string, pageUrl: string): string {
  return `https://x.com/intent/post?text=${encodeURIComponent(caption)}&url=${encodeURIComponent(pageUrl)}`;
}
