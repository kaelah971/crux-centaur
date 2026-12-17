// The CRUX Trade Card — one live thesis boiled down to the 10-second decision:
// what's the trade, am I late, who's actually in it, what kills it, and did it pass my rules.

import Link from "next/link";
import type { ReactNode } from "react";
import {
  ArrowRight,
  CheckCircle2,
  Crosshair,
  Target,
  Users,
  XCircle,
} from "lucide-react";
import { computeTradeRead } from "@/lib/trade-read";
import { fmtMoney, fmtPct, fmtPercentPlain, isNum } from "@/lib/format";
import type {
  AssetInfo,
  AssetPositionSummary,
  AssetSignals,
  PolicyGateResult,
  RegimeClassification,
  ThesisSummary,
} from "@/lib/types";
import { RegimeTag, SideChip, TickerAvatar } from "./primitives";

export interface TradeCardProps {
  asset: AssetInfo;
  thesis: ThesisSummary;
  regime?: Pick<RegimeClassification, "regime"> | null;
  signals?: AssetSignals | null;
  leadBackerName?: string | null;
  leadWinRatePct?: number | null;
  leadSample?: number | null;
  backerCount?: number | null;
  holdingCount?: number | null;
  positions?: AssetPositionSummary | null;
  gate?: PolicyGateResult | null;
  presetLabel?: string | null;
  eyebrow?: string | null;
  strengthLabel?: string | null;
  matchChip?: ReactNode;
  ctaHref?: string | null;
  ctaLabel?: string | null;
  ctaOnClick?: () => void;
  footer?: ReactNode;
  compact?: boolean;
}

const TONE_TEXT: Record<string, string> = {
  good: "text-[#0a8f68]",
  warn: "text-[#bd7704]",
  bad: "text-[#d23c50]",
  ink: "text-fg",
  mute: "text-mute",
};

export function TradeCard({
  asset,
  thesis,
  regime,
  signals,
  leadBackerName,
  leadWinRatePct,
  leadSample,
  backerCount,
  holdingCount,
  positions,
  gate,
  presetLabel,
  eyebrow,
  strengthLabel,
  matchChip,
  ctaHref,
  ctaLabel,
  ctaOnClick,
  footer,
  compact = false,
}: TradeCardProps) {
  const read = computeTradeRead({ signals: signals ?? {}, side: thesis.side });
  const backers = backerCount ?? thesis.backerCount ?? 0;
  const wrongIf = (thesis.wrongIf ?? "").trim();
  const approved = gate?.verdict === "APPROVED";

  return (
    <article
      className={`overflow-hidden rounded-[28px] border border-[#d3ccf5] bg-[linear-gradient(165deg,#ffffff_0%,#fbfaff_48%,#f1efff_100%)] shadow-[0_24px_60px_-30px_rgba(45,32,120,0.35)] ${
        compact ? "" : "p-5 sm:p-6"
      }`}
    >
      {/* Eyebrow row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#5b48f5] px-2.5 py-1 font-mono text-[9.5px] font-semibold uppercase tracking-[0.1em] leading-none text-white">
            <Crosshair className="h-3 w-3" /> {eyebrow ?? "Trade card"}
          </span>
          {regime ? <RegimeTag regime={regime.regime} short /> : null}
          {strengthLabel ? (
            <span className="rounded-full border border-line bg-white px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.08em] leading-none text-mute">
              {strengthLabel}
            </span>
          ) : null}
        </div>
        {matchChip}
      </div>

      {/* Asset header */}
      <div className="mt-3.5 flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <TickerAvatar symbol={asset.symbol} size={compact ? "sm" : "md"} />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <h2 className="font-display text-[24px] font-bold leading-none tracking-[-0.02em] text-fg sm:text-[28px]">
                {asset.symbol}
              </h2>
              <SideChip side={thesis.side} />
              <span className="truncate text-[12.5px] text-mute">{asset.name}</span>
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-[9.5px] uppercase tracking-[0.06em] text-mute">
              {thesis.category ? <span>{thesis.category}</span> : null}
              {thesis.horizon ? <span>· {thesis.horizon}</span> : null}
              <span>· thesis #{thesis.id}</span>
            </div>
          </div>
        </div>
        <div className="text-right">
          <div className="font-display text-[24px] font-bold leading-none tracking-tight text-fg">
            {read.livePrice != null ? fmtMoney(read.livePrice) : "—"}
          </div>
          <div className="mt-1 font-mono text-[9px] uppercase tracking-[0.08em] text-mute">
            {read.livePrice != null ? read.priceSource ?? "live price" : "live price unavailable"}
          </div>
        </div>
      </div>

      {/* Claim */}
      <h3 className="mt-3.5 font-display text-[18px] font-semibold leading-snug tracking-[-0.01em] text-fg sm:text-[20px]">
        {thesis.title}
      </h3>
      {read.signalLine ? (
        <p className="mt-1.5 font-mono text-[10.5px] leading-relaxed text-mute">{read.signalLine}</p>
      ) : null}

      {/* Three reads */}
      <div className="mt-4 grid gap-2.5 sm:grid-cols-3">
        {/* Am I late? */}
        <div className="rounded-[18px] border border-line bg-white/80 p-3.5">
          <div className="font-mono text-[9px] font-semibold uppercase tracking-[0.12em] text-mute">
            Am I late?
          </div>
          <div className={`mt-1.5 font-display text-[16px] font-bold leading-tight tracking-tight ${TONE_TEXT[read.driftTone]}`}>
            {read.driftHeadline}
          </div>
          <p className="mt-1 text-[11.5px] leading-snug text-mute">{read.driftHint}</p>
          {read.avgEntry != null ? (
            <p className="mt-2 font-mono text-[10px] text-dim">
              Crowd avg entry {fmtMoney(read.avgEntry)}
            </p>
          ) : null}
        </div>

        {/* Who's in it */}
        <div className="rounded-[18px] border border-line bg-white/80 p-3.5">
          <div className="flex items-center gap-1.5 font-mono text-[9px] font-semibold uppercase tracking-[0.12em] text-mute">
            <Users className="h-3 w-3" /> Who&apos;s in it?
          </div>
          <div className="mt-1.5 font-display text-[16px] font-bold leading-tight tracking-tight text-fg">
            {backers} backer{backers === 1 ? "" : "s"}
            {holdingCount != null ? ` · ${holdingCount} holding` : ""}
          </div>
          <p className="mt-1 text-[11.5px] leading-snug text-mute">
            {positions
              ? positions.totalOpen > 0
                ? `Open interest now: ${positions.openLongCount} long / ${positions.openShortCount} short · ${positions.distinctHolders} distinct holders.`
                : "No open positions on Centaur's book for this asset right now."
              : "Open the trade card for live long / short open interest."}
          </p>
          {leadBackerName ? (
            <p className="mt-2 font-mono text-[10px] text-dim">
              Lead {leadBackerName}
              {isNum(leadWinRatePct) && isNum(leadSample)
                ? ` · ${fmtPercentPlain(leadWinRatePct, 1)} 30D win · ${leadSample} scored`
                : " · no 30D record yet"}
            </p>
          ) : null}
        </div>

        {/* What kills it */}
        <div className="rounded-[18px] border border-[#f1c9cd] bg-[#fff5f5] p-3.5">
          <div className="flex items-center gap-1.5 font-mono text-[9px] font-semibold uppercase tracking-[0.12em] text-[#d23c50]">
            <Target className="h-3 w-3" /> What kills it?
          </div>
          <p className="mt-1.5 text-[12.5px] font-medium leading-snug text-[#7d2536]">
            {wrongIf || "No written wrong-if on this thesis — CRUX cannot lock a kill-switch without one."}
          </p>
        </div>
      </div>

      {/* Gate result */}
      {gate ? (
        <div
          className={`mt-3.5 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-[18px] border px-3.5 py-3 ${
            approved ? "border-[#bfe7d6] bg-[#eefbf5]" : "border-[#f1c9cd] bg-[#fff1f2]"
          }`}
        >
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.08em] leading-none ${
              approved ? "bg-[#0fa875] text-white" : "bg-[#ef4468] text-white"
            }`}
          >
            {approved ? <CheckCircle2 className="h-3 w-3" /> : <XCircle className="h-3 w-3" />}
            {approved ? "Approved by your rules" : "Blocked by your rules"}
          </span>
          <span className="text-[12px] font-medium text-fg">
            {gate.passedCount}/{gate.totalRules} checks passed
            {presetLabel ? ` under ${presetLabel}` : ""}
          </span>
          {!approved && gate.blockers.length > 0 ? (
            <span className="w-full text-[11.5px] leading-snug text-[#8f2a42] sm:w-auto sm:flex-1">
              Blockers: {gate.blockers.map((b) => b.label).join(" · ")}
            </span>
          ) : null}
        </div>
      ) : null}

      {/* CTA */}
      {ctaHref || footer ? (
        <div className="mt-4 flex flex-wrap items-center gap-2.5">
          {ctaHref ? (
            <Link
              href={ctaHref}
              onClick={ctaOnClick}
              className="inline-flex items-center gap-2 rounded-full bg-[#5b48f5] px-5 py-2.5 text-[13px] font-semibold text-white shadow-hero transition hover:bg-[#4a38e0] active:scale-[0.98]"
            >
              {ctaLabel ?? "Copy this call"} <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          ) : null}
          {footer}
        </div>
      ) : null}
    </article>
  );
}

/** Small bonus card used on the /trade page: live positioning book summary. */
export function TradeReadStrip({ read }: { read: ReturnType<typeof computeTradeRead> }) {
  const cells = [
    { k: "Live price", v: read.livePrice != null ? fmtMoney(read.livePrice) : "—" },
    { k: "Avg crowd entry", v: read.avgEntry != null ? fmtMoney(read.avgEntry) : "—" },
    {
      k: "Chase since avg entry",
      v: read.driftPct != null ? fmtPct(read.driftPct, 1) : "—",
      tone: read.driftTone,
    },
    { k: "Crowd open return", v: read.openReturnPct != null ? fmtPct(read.openReturnPct, 1) : "—" },
  ];
  return (
    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
      {cells.map((c) => (
        <div key={c.k} className="rounded-[18px] border border-line bg-panel px-3.5 py-3">
          <div className="font-mono text-[9px] uppercase tracking-[0.1em] text-mute">{c.k}</div>
          <div
            className={`mt-1 font-display text-[17px] font-bold leading-none tracking-tight ${
              c.tone ? TONE_TEXT[c.tone] : "text-fg"
            }`}
          >
            {c.v}
          </div>
        </div>
      ))}
    </div>
  );
}
