"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { Check, Download, ExternalLink, Link2, Share2 } from "lucide-react";
import { Sheet, XGlyph } from "./primitives";
import { cx } from "@/components/ui";
import {
  buildShareCaption,
  buildXIntentUrl,
  sanitizeBelief,
  thesisCardApiUrl,
  thesisSharePath,
} from "@/lib/share-card";

export interface ShareTarget {
  assetId: number;
  thesisId: number;
  symbol: string;
  side: string;
  title: string;
  wrongIf?: string | null;
  belief?: string | null;
}

function useCopied(): [string | null, (key: string, text: string) => void] {
  const [copied, setCopied] = useState<string | null>(null);
  const copy = (key: string, text: string) => {
    try {
      navigator.clipboard?.writeText(text).then(
        () => {
          setCopied(key);
          window.setTimeout(() => setCopied((c) => (c === key ? null : c)), 1800);
        },
        () => {},
      );
    } catch {
      // Clipboard unavailable
    }
  };
  return [copied, copy];
}

function buildLinks(target: ShareTarget, origin: string, belief: string | null) {
  const path = thesisSharePath(target.thesisId, target.assetId, belief);
  const pageUrl = `${origin}${path}`;
  const caption = buildShareCaption({
    symbol: target.symbol,
    side: target.side,
    title: target.title,
    wrongIf: target.wrongIf,
    belief,
  });
  return {
    path,
    pageUrl,
    caption,
    xHref: buildXIntentUrl(caption, pageUrl),
    cardUrl: thesisCardApiUrl(target.thesisId, target.assetId, { belief }),
    downloadUrl: thesisCardApiUrl(target.thesisId, target.assetId, { belief, download: true }),
  };
}

/* ------------------------------ sheet body ------------------------------- */

function ShareSheetBody({ target }: { target: ShareTarget }) {
  const belief = sanitizeBelief(target.belief ?? "") || null;
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const { path, pageUrl, caption, xHref, cardUrl, downloadUrl } = buildLinks(target, origin, belief);
  const [copied, copy] = useCopied();

  return (
    <div className="space-y-4">
      {/* Live card preview */}
      <div className="overflow-hidden rounded-[20px] border border-line bg-white shadow-soft">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={cardUrl}
          alt={`${target.side} ${target.symbol} thesis card`}
          width={1200}
          height={630}
          className="block h-auto w-full"
        />
      </div>

      {/* Primary share actions */}
      <div className="grid gap-2 sm:grid-cols-2">
        <a
          href={xHref}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center justify-center gap-2 rounded-full bg-[#17142b] px-4 py-3 text-[13.5px] font-semibold text-white transition hover:bg-[#2b2546] active:scale-[0.99]"
        >
          <XGlyph className="h-3.5 w-3.5" /> Post on X
        </a>
        <a
          href={downloadUrl}
          className="inline-flex items-center justify-center gap-2 rounded-full bg-[#5b48f5] px-4 py-3 text-[13.5px] font-semibold text-white transition hover:bg-[#4a38e0] active:scale-[0.99]"
        >
          <Download className="h-4 w-4" /> Download PNG
        </a>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => copy("link", pageUrl || path)}
          className="inline-flex items-center justify-center gap-1.5 rounded-full border border-line bg-white px-3.5 py-2.5 text-[12.5px] font-medium text-fg transition hover:border-line2"
        >
          {copied === "link" ? (
            <Check className="h-3.5 w-3.5 text-[#0a8f68]" />
          ) : (
            <Link2 className="h-3.5 w-3.5 text-[#5b48f5]" />
          )}
          {copied === "link" ? "Link copied" : "Copy link"}
        </button>
        <button
          type="button"
          onClick={() => copy("caption", caption)}
          className="inline-flex items-center justify-center gap-1.5 rounded-full border border-line bg-white px-3.5 py-2.5 text-[12.5px] font-medium text-fg transition hover:border-line2"
        >
          {copied === "caption" ? (
            <Check className="h-3.5 w-3.5 text-[#0a8f68]" />
          ) : (
            <Link2 className="h-3.5 w-3.5 text-[#5b48f5]" />
          )}
          {copied === "caption" ? "Caption copied" : "Copy caption"}
        </button>
      </div>

      {/* Suggested X caption */}
      <div className="rounded-[18px] border border-line bg-[#f8f7ff] px-4 py-3">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-[9px] font-semibold uppercase tracking-[0.12em] text-mute">
            Suggested X caption
          </span>
          <span className="font-mono text-[9.5px] text-mute">{caption.length}/250</span>
        </div>
        <p className="mt-1.5 whitespace-pre-line text-[12.5px] leading-relaxed text-fg">{caption}</p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <Link
          href={path}
          className="inline-flex items-center gap-1 text-[12px] font-medium text-[#5b48f5] hover:underline"
        >
          Open share page <ExternalLink className="h-3 w-3" />
        </Link>
        <span className="font-mono text-[9.5px] text-mute">Live Centaur data · paper only</span>
      </div>

      <p className="px-1 text-[11.5px] leading-relaxed text-mute">
        On X: attach the downloaded PNG for the biggest preview, or post the caption — the share link
        unfurls this card automatically. Data is live, so the card changes as Centaur does.
      </p>
    </div>
  );
}

/* ------------------------------- trigger -------------------------------- */

export function ShareThesisButton({
  assetId,
  thesisId,
  symbol,
  side,
  title,
  wrongIf,
  belief,
  label = "Share card",
  className,
}: ShareTarget & { label?: string; className?: string }) {
  const [open, setOpen] = useState(false);
  const target: ShareTarget = { assetId, thesisId, symbol, side, title, wrongIf, belief };
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={cx(
          "inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-4 py-2.5 text-[12.5px] font-medium text-fg transition hover:border-line2 active:scale-[0.98]",
          className,
        )}
      >
        <Share2 className="h-3.5 w-3.5 text-[#5b48f5]" /> {label}
      </button>
      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title="Share thesis card"
        subtitle="Post it on X, download the PNG, or copy the link."
        width="max-w-[600px]"
      >
        {open && <ShareSheetBody target={target} />}
      </Sheet>
    </>
  );
}

/* --------------------- actions for the public share page --------------------- */

const subscribeOrigin = () => () => {};
function useOrigin(): string {
  return useSyncExternalStore(
    subscribeOrigin,
    () => window.location.origin,
    () => "",
  );
}

export function SharePageActions({ target }: { target: ShareTarget }) {
  const origin = useOrigin();
  const [copied, copy] = useCopied();
  const belief = sanitizeBelief(target.belief ?? "") || null;
  const { path, caption, xHref, downloadUrl } = buildLinks(target, origin, belief);

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <a
          href={xHref}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center justify-center gap-2 rounded-full bg-[#17142b] px-4 py-3 text-[13px] font-semibold text-white transition hover:bg-[#2b2546] active:scale-[0.98]"
        >
          <XGlyph className="h-3.5 w-3.5" /> Post on X
        </a>
        <a
          href={downloadUrl}
          className="inline-flex items-center justify-center gap-2 rounded-full bg-[#5b48f5] px-4 py-3 text-[13px] font-semibold text-white transition hover:bg-[#4a38e0] active:scale-[0.98]"
        >
          <Download className="h-4 w-4" /> Download PNG
        </a>
        <button
          type="button"
          onClick={() => copy("link", origin ? `${origin}${path}` : path)}
          className="inline-flex items-center justify-center gap-1.5 rounded-full border border-line bg-white px-3.5 py-3 text-[13px] font-medium text-fg transition hover:border-line2"
        >
          {copied === "link" ? (
            <Check className="h-3.5 w-3.5 text-[#0a8f68]" />
          ) : (
            <Link2 className="h-3.5 w-3.5 text-[#5b48f5]" />
          )}
          {copied === "link" ? "Copied" : "Copy link"}
        </button>
        <button
          type="button"
          onClick={() => copy("caption", caption)}
          className="inline-flex items-center justify-center gap-1.5 rounded-full border border-line bg-white px-3.5 py-3 text-[13px] font-medium text-fg transition hover:border-line2"
        >
          {copied === "caption" ? (
            <Check className="h-3.5 w-3.5 text-[#0a8f68]" />
          ) : (
            <Link2 className="h-3.5 w-3.5 text-[#5b48f5]" />
          )}
          {copied === "caption" ? "Copied" : "Copy caption"}
        </button>
      </div>
    </div>
  );
}
