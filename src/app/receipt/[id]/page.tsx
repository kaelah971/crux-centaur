import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowUpRight,
  CheckCircle2,
  ExternalLink,
  FileImage,
  ShieldAlert,
  XCircle,
} from "lucide-react";
import { plainCopy } from "@/lib/copy";
import { LogoMark, ACTION_LABEL, ACTION_STYLE, SideBadge, cx } from "@/components/ui";
import { fmtUtcDateTime, safeUrl, signed, truncate } from "@/lib/format";
import { readState } from "@/lib/store";
import type { ProofLedgerEntry } from "@/lib/types";

export const dynamic = "force-dynamic";

const SITE = "https://crux-centaur.vercel.app";

async function findEntry(id: string): Promise<ProofLedgerEntry | null> {
  try {
    const state = await readState();
    return state.ledger.find((e) => e.id === id) ?? state.ledger.find((e) => e.id.startsWith(id)) ?? null;
  } catch {
    return null;
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const entry = await findEntry(id);
  if (!entry) return { title: "Record not found · CRUX" };
  const label = ACTION_LABEL[entry.actionType] ?? entry.actionType;
  const title = `CRUX record · ${label} ${entry.direction} ${entry.assetSymbol}`;
  const description = truncate(plainCopy(entry.summary), 180);
  const image = `${SITE}/api/receipt/${entry.id}`;
  return {
    title,
    description,
    openGraph: { title, description, images: [{ url: image, width: 1200, height: 630 }] },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}

function KV({ k, v, tone }: { k: string; v: string; tone?: string }) {
  return (
    <div className="min-w-0 rounded-[16px] bg-[#f8f7ff] px-3.5 py-3">
      <div className="font-mono text-[9px] uppercase tracking-[0.1em] text-mute">{k}</div>
      <div className={cx("mt-1 break-words font-display text-[15px] font-semibold leading-snug tracking-tight", tone ?? "text-fg")}>
        {v}
      </div>
    </div>
  );
}

export default async function ReceiptPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const entry = await findEntry(id);

  if (!entry) {
    return (
      <main className="mx-auto flex min-h-screen max-w-xl flex-col items-center justify-center px-5 py-16 text-center">
        <span className="flex h-12 w-12 items-center justify-center rounded-[16px] border border-[#d9d3f5] bg-[#f0edff] text-[#5b48f5]">
          <LogoMark className="h-5 w-5" />
        </span>
        <h1 className="mt-4 font-display text-[26px] font-semibold tracking-tight text-fg">
          Record not found
        </h1>
        <p className="mt-2 text-[13.5px] leading-relaxed text-mute">
          No CRUX decision log record matches{" "}
          <span className="break-all font-mono text-[12px] text-dim">{id}</span>. Records live in the
          shared production log — open the Decision log to copy a current link.
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          <Link
            href="/portfolio?tab=ledger"
            className="inline-flex items-center gap-1.5 rounded-full bg-[#5b48f5] px-4 py-2.5 text-[13px] font-semibold text-white"
          >
            Open Decision log <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-full border border-line bg-panel px-4 py-2.5 text-[13px] font-medium text-fg"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> crux-centaur.vercel.app
          </Link>
        </div>
      </main>
    );
  }

  const s = entry.evidenceSnapshot;
  const style = ACTION_STYLE[entry.actionType];
  const label = ACTION_LABEL[entry.actionType] ?? entry.actionType;
  const passed = entry.ruleResults.filter((r) => r.passed).length;

  return (
    <div className="min-h-screen bg-[linear-gradient(160deg,#ffffff_0%,#f7f5ff_45%,#efecff_100%)] pb-14">
      <header className="mx-auto flex max-w-[900px] flex-wrap items-center justify-between gap-3 px-4 pb-4 pt-6 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-[12px] border border-[#d9d3f5] bg-[#f0edff] text-[#5b48f5]">
            <LogoMark className="h-[17px] w-[17px]" />
          </span>
          <span className="leading-none">
            <span className="block font-display text-[17px] font-bold tracking-[0.14em] text-fg">CRUX</span>
            <span className="mt-1 block font-mono text-[8.5px] uppercase tracking-[0.13em] text-mute">
              Permission layer for agentic social trades
            </span>
          </span>
        </Link>
        <div className="flex items-center gap-2">
          <a
            href={`/api/receipt/${entry.id}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-4 py-2 text-[12.5px] font-semibold text-fg transition hover:border-line2"
          >
            <FileImage className="h-3.5 w-3.5 text-[#5b48f5]" /> Download PNG
          </a>
          <Link
            href="/app"
            className="inline-flex items-center gap-1.5 rounded-full bg-[#5b48f5] px-4 py-2 text-[12.5px] font-semibold text-white transition hover:bg-[#4a38e0]"
          >
            Open CRUX <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-[900px] px-4 sm:px-6">
        {/* Hero receipt */}
        <section className="overflow-hidden rounded-[30px] border border-line bg-white shadow-[0_30px_80px_-40px_rgba(45,32,120,0.4)]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4 sm:px-7">
            <div className="flex items-center gap-2">
              <span className={cx("inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] font-bold leading-none", style.pill)}>
                {entry.actionType === "TRAP_BLOCKED" || entry.actionType === "KILL_SWITCH_FIRED" ? (
                  <ShieldAlert className="h-3.5 w-3.5" />
                ) : entry.actionType === "TICKET_CLOSED" ? (
                  <XCircle className="h-3.5 w-3.5" />
                ) : (
                  <CheckCircle2 className="h-3.5 w-3.5" />
                )}
                {label}
              </span>
              <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-mute">
                Decision record
              </span>
            </div>
            <span className="font-mono text-[11px] text-mute">{fmtUtcDateTime(entry.timestamp)}</span>
          </div>

          <div className="px-5 py-5 sm:px-7 sm:py-6">
            <div className="flex flex-wrap items-end gap-x-4 gap-y-2">
              <h1 className="font-display text-[44px] font-bold leading-none tracking-[-0.03em] text-fg sm:text-[56px]">
                {entry.assetSymbol}
              </h1>
              <SideBadge side={entry.direction} className="mb-1.5 px-2.5 py-1 text-[11.5px]" />
              {entry.thesisId != null && (
                <span className="mb-1.5 font-mono text-[11px] text-mute">thesis #{entry.thesisId}</span>
              )}
              <span className="mb-1.5 font-mono text-[11px] text-mute">
                regime {String(entry.regime).replace(/_/g, " ").toLowerCase()}
              </span>
            </div>
            <p className="mt-3 max-w-2xl text-[15px] font-medium leading-relaxed text-[#2c2350] sm:text-[16px]">
              {plainCopy(entry.summary)}
            </p>

            {s.wrongIf && (
              <div className="mt-4 rounded-[18px] border border-[#f1c9cd] bg-[#fff5f5] px-4 py-3.5">
                <div className="font-mono text-[9.5px] font-semibold uppercase tracking-[0.12em] text-[#d23c50]">
                  Invalidation rule on file
                </div>
                <p className="mt-1 text-[13.5px] font-medium leading-relaxed text-[#7d2536]">{s.wrongIf}</p>
              </div>
            )}

            {/* Evidence snapshot */}
            <h2 className="mt-6 font-display text-[15px] font-semibold tracking-tight text-fg">
              Evidence at decision time
            </h2>
            <div className="mt-2.5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <KV k="Win rate · 30D" v={s.winRatePct != null ? `${s.winRatePct.toFixed(1)}%` : "—"} />
              <KV k="Scored sample" v={s.sampleSize != null ? `${s.sampleSize} positions` : "—"} />
              <KV
                k="Backers"
                v={
                  s.backerCount != null
                    ? `${s.backerCount}${s.holdingCount != null ? ` · ${s.holdingCount} holding` : ""}`
                    : "—"
                }
              />
              <KV k="Entry drift" v={s.entryDriftPct != null ? `${signed(s.entryDriftPct)}%` : "No reference"} />
              <KV k="Leaders direction" v={s.smartMoneyDirection?.toUpperCase() ?? "—"} />
              <KV k="Crowd direction" v={s.crowdDirection?.toUpperCase() ?? "—"} />
              <KV k="Crowded side" v={s.trapSide?.toUpperCase() ?? "None"} />
              <KV k="Invalidation rule" v={s.wrongIfCount > 0 ? "Present" : "Missing"} />
            </div>
          </div>
        </section>

        {/* Rules */}
        {entry.ruleResults.length > 0 && (
          <section className="mt-4 rounded-[26px] border border-line bg-white p-5 shadow-soft sm:p-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-display text-[18px] font-semibold tracking-tight text-fg">
                Rule breakdown
              </h2>
              <span className="font-mono text-[11px] text-mute">
                {passed}/{entry.ruleResults.length} checks passed
              </span>
            </div>
            <ul className="mt-3 grid gap-2.5 md:grid-cols-2">
              {entry.ruleResults.map((r) => (
                <li
                  key={r.ruleId}
                  className={cx(
                    "flex items-start gap-2.5 rounded-[18px] border px-4 py-3",
                    r.passed ? "border-line bg-[#fbfaff]" : "border-[#f1c9cd] bg-[#fff5f5]",
                  )}
                >
                  {r.passed ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#0a8f68]" />
                  ) : (
                    <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#d23c50]" />
                  )}
                  <div className="min-w-0">
                    <div className="text-[13px] font-semibold text-fg">{plainCopy(r.label)}</div>
                    <div className="mt-0.5 text-[12px] leading-snug text-mute">
                      {plainCopy(r.actualDisplay)} · needs {plainCopy(r.thresholdDisplay)}
                    </div>
                    <div className="mt-1 text-[11.5px] leading-relaxed text-mute">{plainCopy(r.reason)}</div>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* Trigger / override */}
        {(entry.triggeredReasons.length > 0 || entry.overrideReason) && (
          <section className="mt-4 space-y-3">
            {entry.triggeredReasons.length > 0 && (
              <div className="rounded-[24px] border border-[#f1c9cd] bg-[#fff5f5] px-5 py-4">
                <div className="font-display text-[14px] font-semibold text-[#c9304e]">Exit triggers</div>
                <ul className="mt-1.5 space-y-1 text-[12.5px] leading-relaxed text-[#8f2a42]">
                  {entry.triggeredReasons.map((r, i) => (
                    <li key={i}>• {plainCopy(r)}</li>
                  ))}
                </ul>
              </div>
            )}
            {entry.overrideReason && (
              <div className="rounded-[24px] border border-[#f0d9ae] bg-[#fff8ea] px-5 py-4 text-[12.5px] leading-relaxed text-[#8a5c04]">
                <span className="font-semibold">Override reason: </span>
                {entry.overrideReason}
              </div>
            )}
          </section>
        )}

        {/* Record footer */}
        <section className="mt-4 rounded-[24px] border border-line bg-white/80 px-5 py-4">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 font-mono text-[10.5px] text-mute">
            <span>Entry {entry.id}</span>
            {entry.ticketId && <span>Position {entry.ticketId.slice(0, 8)}…</span>}
            {entry.centaurRequestId && <span>Centaur request {entry.centaurRequestId}</span>}
          </div>
          {entry.sourceUrls.length > 0 && (
            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              <span className="font-mono text-[9.5px] uppercase tracking-[0.1em] text-mute">Sources</span>
              {entry.sourceUrls.map((u, i) => {
                const url = safeUrl(u);
                return url ? (
                  <a
                    key={i}
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-full border border-line bg-white px-3 py-1 text-[11.5px] font-medium text-[#4f3ef0] hover:underline"
                  >
                    Source {i + 1} <ExternalLink className="h-3 w-3" />
                  </a>
                ) : null;
              })}
            </div>
          )}
          <p className="mt-3 text-[11.5px] leading-relaxed text-mute">
            Record generated from CRUX&apos;s decision log. Rules are evaluated deterministically on live
            Centaur API v2 data; numbers are the values at decision time. Paper only — CRUX never
            places orders and takes no custody.
          </p>
        </section>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/portfolio?tab=ledger"
            className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-dim transition hover:text-fg"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to the Decision log
          </Link>
          <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-mute">
            crux-centaur.vercel.app
          </span>
        </div>
      </main>
    </div>
  );
}
