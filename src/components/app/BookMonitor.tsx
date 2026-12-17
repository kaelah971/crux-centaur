"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  Bell,
  Loader2,
  RefreshCw,
  ShieldAlert,
  Target,
  Users,
} from "lucide-react";
import { cx, SideBadge, StatusPill, TickerTile } from "@/components/ui";
import { plainCopy } from "@/lib/copy";
import { fmtMoney, fmtPct, isNum, truncate } from "@/lib/format";
import type { BookMonitorData, BookTicketView } from "@/lib/types";

function returnTone(n: number | null): string {
  if (!isNum(n)) return "text-mute";
  if (n > 0.005) return "text-[#0a8f68]";
  if (n < -0.005) return "text-[#d23c50]";
  return "text-dim";
}

export function BookMonitor({ onOpenAlerts }: { onOpenAlerts?: () => void }) {
  const [data, setData] = useState<BookMonitorData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [syncing, setSyncing] = useState<string | null>(null);
  const [syncNote, setSyncNote] = useState<{ id: string; tone: "ok" | "err"; text: string } | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/book", { cache: "no-store" });
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error?.message ?? `Request failed (HTTP ${res.status}).`);
      setData(json as BookMonitorData);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load your paper portfolio.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const kick = window.setTimeout(() => {
      void load();
    }, 0);
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, 45_000);
    return () => {
      window.clearTimeout(kick);
      window.clearInterval(id);
    };
  }, [load]);

  async function syncTicket(view: BookTicketView) {
    if (syncing) return;
    setSyncing(view.ticket.id);
    setSyncNote(null);
    try {
      const res = await fetch(`/api/tickets/${view.ticket.id}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "sync" }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.ok) {
        throw new Error(json?.error?.message ?? `Sync failed (HTTP ${res.status}).`);
      }
      setSyncNote({
        id: view.ticket.id,
        tone: "ok",
        text: json.entry?.summary ? plainCopy(json.entry.summary) : "Synced live.",
      });
      await load();
    } catch (err) {
      setSyncNote({
        id: view.ticket.id,
        tone: "err",
        text: err instanceof Error ? err.message : "Sync failed.",
      });
    } finally {
      setSyncing(null);
    }
  }

  const all = data?.tickets ?? [];
  const active = all.filter((v) => v.ticket.status !== "CLOSED");
  const summary = data?.summary;
  const unread = data?.alerts.filter((a) => !a.read).length ?? 0;

  /* ------------------------------- empty state ------------------------------ */
  if (!loading && data && active.length === 0) {
    return (
      <section className="flex flex-wrap items-center gap-3 rounded-[22px] border border-dashed border-[#cfc8f2] bg-[linear-gradient(140deg,#f7f5ff_0%,#ffffff_70%)] px-4 py-3.5">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#d9d3f5] bg-white text-[#5b48f5]">
          <Target className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="font-display text-[15.5px] font-semibold tracking-tight text-fg">
            {all.length === 0 ? "No paper positions yet" : "No open paper positions"}
          </div>
          <div className="mt-0.5 font-mono text-[10px] uppercase tracking-[0.1em] text-mute">
            Paper only · {all.length} closed
          </div>
        </div>
        <Link
          href="/theses"
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#5b48f5] px-4 py-2 text-[12.5px] font-semibold text-white transition hover:bg-[#4a38e0]"
        >
          Find a trade <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </section>
    );
  }

  return (
    <section className="overflow-hidden rounded-[26px] border border-line bg-panel shadow-soft">
      {/* Slim header */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3.5 sm:px-5">
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <span className="relative flex h-2 w-2 shrink-0">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#0fa875] opacity-60" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-[#0fa875]" />
          </span>
          <div className="min-w-0">
            <div className="font-mono text-[9.5px] font-semibold uppercase tracking-[0.14em] text-mute">
              Today in your portfolio
            </div>
            <div className="mt-1 flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
              <span className="font-display text-[21px] font-bold leading-none tracking-tight text-fg">
                {summary ? `${summary.active} open position${summary.active === 1 ? "" : "s"}` : "Loading…"}
              </span>
              {summary && summary.avgReturnPct != null ? (
                <span className={cx("font-display text-[21px] font-bold leading-none tracking-tight", returnTone(summary.avgReturnPct))}>
                  {fmtPct(summary.avgReturnPct, 2)}
                  <span className="ml-1.5 font-sans text-[10.5px] font-medium tracking-normal text-mute">
                    avg paper
                  </span>
                </span>
              ) : null}
              {summary && summary.triggered > 0 ? (
                <span className="rounded-full bg-[#ef4468]/10 px-2 py-0.5 text-[10px] font-bold leading-none text-[#d23c50]">
                  {summary.triggered} exit{summary.triggered === 1 ? "" : "s"}
                </span>
              ) : null}
              {summary && summary.warning > 0 ? (
                <span className="rounded-full bg-[#dd8b05]/15 px-2 py-0.5 text-[10px] font-bold leading-none text-[#9a6603]">
                  {summary.warning} in review
                </span>
              ) : null}
            </div>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setLoading(true);
              void load();
            }}
            disabled={loading}
            aria-label="Refresh paper portfolio"
            title="Refresh live marks"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-line bg-white text-fg transition hover:border-line2 disabled:opacity-60"
          >
            <RefreshCw className={cx("h-3.5 w-3.5", loading && "animate-spin")} />
          </button>
          {onOpenAlerts ? (
            <button
              type="button"
              onClick={onOpenAlerts}
              aria-label={unread > 0 ? `Alerts, ${unread} unread` : "Alerts"}
              className="relative flex h-9 items-center gap-1.5 rounded-full border border-line bg-white px-3.5 text-[12px] font-medium text-fg transition hover:border-line2"
            >
              <Bell className="h-3.5 w-3.5 text-[#5b48f5]" />
              <span className="hidden sm:inline">Alerts</span>
              {unread > 0 && (
                <span className="inline-flex h-[17px] min-w-[17px] items-center justify-center rounded-full bg-[#5b48f5] px-1 font-mono text-[9px] font-bold leading-none text-white">
                  {unread}
                </span>
              )}
            </button>
          ) : null}
        </div>
      </div>

      {error && (
        <div className="mx-3 mt-0 flex items-start gap-2 rounded-[14px] bg-[#fff1f2] px-3 py-2 text-[11.5px] text-[#b8324f] sm:mx-4">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {loading && !data && (
        <div className="grid grid-cols-1 gap-2.5 border-t border-line p-3 sm:p-4 md:grid-cols-2">
          {[0, 1].map((i) => (
            <div key={i} className="h-[118px] animate-pulse rounded-[20px] bg-panel2" />
          ))}
        </div>
      )}

      {/* Ticket cards — scannable, action first */}
      {active.length > 0 && (
        <div className="grid grid-cols-1 gap-2.5 border-t border-line p-3 sm:p-4 md:grid-cols-2">
          {active.map((view) => {
            const t = view.ticket;
            const stillIn = view.initialHoldingStillIn;
            const initialHolding = t.initialHoldingBackerIds?.length ?? t.initialHoldingCount ?? 0;
            const triggered = t.status === "KILL_SWITCH_TRIGGERED";
            const backfilled =
              view.entrySource &&
              view.entrySource !== "entry snapshot" &&
              view.entrySource !== "live quote at entry";
            return (
              <article
                key={t.id}
                className={cx(
                  "min-w-0 rounded-[20px] border bg-white p-3.5",
                  triggered
                    ? "border-[#ef4468]/35 shadow-[0_16px_36px_-26px_rgba(210,60,80,0.55)]"
                    : t.status === "WARNING"
                      ? "border-[#dd8b05]/35"
                      : "border-line",
                )}
              >
                <div className="flex items-start gap-2.5">
                  <TickerTile symbol={t.assetSymbol} size="sm" />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
                      <span className="font-display text-[16px] font-bold leading-none tracking-tight text-fg">
                        {t.assetSymbol}
                      </span>
                      <SideBadge side={t.direction} />
                      <StatusPill status={t.status} />
                    </div>
                    <div
                      className="mt-1.5 truncate font-mono text-[10px] text-mute"
                      title={`Entry ${view.entryPriceAtLock != null ? fmtMoney(view.entryPriceAtLock) : "—"}${
                        backfilled ? ` (${view.entrySource})` : ""
                      } → live ${view.livePrice != null ? fmtMoney(view.livePrice) : "—"}${
                        view.priceSource ? ` (${view.priceSource})` : ""
                      }`}
                    >
                      {backfilled ? "≈" : ""}
                      {view.entryPriceAtLock != null ? fmtMoney(view.entryPriceAtLock) : "—"} →{" "}
                      {view.livePrice != null ? fmtMoney(view.livePrice) : "—"}
                      {backfilled ? <span className="hidden sm:inline"> (entry close)</span> : null}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className={cx("font-display text-[21px] font-bold leading-none tracking-tight", returnTone(view.returnSinceLockPct))}>
                      {view.returnSinceLockPct != null ? fmtPct(view.returnSinceLockPct, 2) : "—"}
                    </div>
                    <div className="mt-1 font-mono text-[8.5px] uppercase tracking-[0.08em] text-mute">
                      paper
                    </div>
                  </div>
                </div>

                {/* Compact Centaur holder check + live open interest */}
                <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                  {stillIn != null && initialHolding > 0 ? (
                    <span
                      title={`${stillIn} of ${initialHolding} backers who held at entry still show an open ${t.direction} position in Centaur's open-position book.`}
                      className={cx(
                        "inline-flex items-center gap-1 rounded-full px-2 py-1 text-[10.5px] font-semibold leading-none",
                        stillIn >= initialHolding
                          ? "bg-[#0fa875]/10 text-[#0a7a57]"
                          : "bg-[#dd8b05]/15 text-[#9a6603]",
                      )}
                    >
                      <Users className="h-3 w-3" /> {stillIn}/{initialHolding} holders still in
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#f7f6fb] px-2 py-1 text-[10.5px] font-medium leading-none text-mute">
                      {t.currentHoldingCount}/{t.initialHoldingCount} holding at sync
                    </span>
                  )}
                  {view.positionsAsset && view.positionsAsset.totalOpen > 0 ? (
                    <span
                      title={`Centaur open-position book for ${t.assetSymbol}: ${view.positionsAsset.openLongCount} long, ${view.positionsAsset.openShortCount} short, ${view.positionsAsset.distinctHolders} distinct holders.`}
                      className="rounded-full bg-[#f3f0ff] px-2 py-1 font-mono text-[10px] font-semibold leading-none text-[#4f3ef0]"
                    >
                      {view.positionsAsset.openLongCount}L · {view.positionsAsset.openShortCount}S
                    </span>
                  ) : null}
                </div>

                {triggered && t.triggeredReasons.length > 0 ? (
                  <div className="mt-2.5 rounded-[14px] bg-[#fff1f2] px-3 py-2 text-[11.5px] leading-snug text-[#8f2a42]">
                    <div className="flex items-center gap-1.5 font-semibold text-[#d23c50]">
                      <ShieldAlert className="h-3.5 w-3.5" /> Exit triggered
                    </div>
                    <ul className="mt-1 space-y-0.5">
                      {t.triggeredReasons.slice(0, 2).map((r, i) => (
                        <li key={i}>• {truncate(plainCopy(r), 130)}</li>
                      ))}
                    </ul>
                  </div>
                ) : t.warnings.length > 0 ? (
                  <div className="mt-2.5 rounded-[14px] bg-[#dd8b05]/10 px-3 py-2 text-[11.5px] leading-snug text-[#8a5c04]">
                    {t.warnings.slice(0, 1).map((w, i) => (
                      <div key={i}>• {truncate(plainCopy(w), 120)}</div>
                    ))}
                  </div>
                ) : null}

                {syncNote?.id === t.id ? (
                  <div
                    className={cx(
                      "mt-2.5 rounded-[14px] px-3 py-2 text-[11.5px] leading-snug",
                      syncNote.tone === "ok"
                        ? "bg-[#0fa875]/10 text-[#0a7a57]"
                        : "bg-[#fff1f2] text-[#b8324f]",
                    )}
                  >
                    {truncate(syncNote.text, 150)}
                  </div>
                ) : null}

                {/* CTAs */}
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void syncTicket(view)}
                    disabled={syncing !== null}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#5b48f5] px-3.5 py-2 text-[12px] font-semibold text-white transition hover:bg-[#4a38e0] disabled:opacity-60"
                  >
                    {syncing === t.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <RefreshCw className="h-3.5 w-3.5" />
                    )}
                    Sync live
                  </button>
                  <Link
                    href={`/trade?asset=${t.assetId}&thesis=${t.thesisId}`}
                    className="inline-flex items-center gap-1 rounded-full border border-line px-3.5 py-2 text-[12px] font-medium text-fg transition hover:border-line2"
                  >
                    Trade card <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                  <Link
                    href="/portfolio?tab=paper"
                    className="ml-auto inline-flex items-center gap-1 text-[12px] font-medium text-mute transition hover:text-fg"
                  >
                    Position <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {data && data.degraded.length > 0 && (
        <div className="border-t border-line px-4 py-2 text-[11px] text-[#a66504] sm:px-5">
          {data.degraded.slice(0, 2).join(" ")}
        </div>
      )}
    </section>
  );
}
