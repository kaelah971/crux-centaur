"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  Bell,
  CheckCircle2,
  Clock,
  Loader2,
  Radio,
  RefreshCw,
  ShieldAlert,
  Target,
} from "lucide-react";
import { cx, SideBadge, StatusPill, TickerTile } from "@/components/ui";
import { MonoTag } from "./primitives";
import { fmtMoney, fmtPct, fmtUtcDateTime, isNum, truncate } from "@/lib/format";
import type { BookMonitorData, BookTicketView, CruxAlert } from "@/lib/types";

function alertTone(kind: CruxAlert["kind"]): string {
  switch (kind) {
    case "KILL_SWITCH_FIRED":
      return "bg-[#ef4468]/10 text-[#d23c50]";
    case "WARNING":
      return "bg-[#dd8b05]/15 text-[#a66504]";
    case "TICKET_ARMED":
    case "THESIS_ENDED":
      return "bg-[#5b48f5]/10 text-[#4f3ef0]";
    default:
      return "bg-[#0fa875]/10 text-[#0a8a63]";
  }
}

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
      setError(err instanceof Error ? err.message : "Could not load your paper book.");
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
      const ticket = json.ticket;
      setSyncNote({
        id: view.ticket.id,
        tone: "ok",
        text:
          json.entry?.summary ??
          `Synced live: ${ticket?.status ?? view.ticket.status}.`,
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

  const active = useMemo(
    () => (data?.tickets ?? []).filter((v) => v.ticket.status !== "CLOSED"),
    [data],
  );
  const closed = useMemo(
    () => (data?.tickets ?? []).filter((v) => v.ticket.status === "CLOSED"),
    [data],
  );
  const summary = data?.summary;

  /* ------------------------------- empty state ------------------------------ */
  if (!loading && data && active.length === 0 && closed.length === 0) {
    return (
      <section className="rounded-[26px] border border-dashed border-[#cfc8f2] bg-[linear-gradient(140deg,#f7f5ff_0%,#ffffff_70%)] px-4 py-4 sm:px-5">
        <div className="flex flex-wrap items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#d9d3f5] bg-white text-[#5b48f5]">
            <Target className="h-4 w-4" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="font-display text-[15.5px] font-semibold tracking-tight text-fg">
              Today in your book — nothing armed yet
            </div>
            <p className="mt-0.5 text-[12px] leading-relaxed text-mute">
              Find a live thesis, get permission from your rules, then arm a paper kill-switch. CRUX
              marks it to live prices and Centaur&apos;s position book here.
            </p>
          </div>
          <Link
            href="/theses"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#5b48f5] px-4 py-2 text-[12.5px] font-semibold text-white transition hover:bg-[#4a38e0]"
          >
            Find a trade card <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </section>
    );
  }

  return (
    <section className="overflow-hidden rounded-[28px] border border-line bg-panel shadow-soft">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-4 py-4 sm:px-5">
        <div>
          <div className="flex items-center gap-2">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#0fa875] opacity-60" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-[#0fa875]" />
            </span>
            <MonoTag>Today in your book · live monitor</MonoTag>
          </div>
          <h2 className="mt-1.5 font-display text-[21px] font-semibold tracking-[-0.015em] text-fg sm:text-[24px]">
            {summary && summary.triggered > 0
              ? `${summary.triggered} kill-switch${summary.triggered === 1 ? "" : "es"} fired — exit review`
              : summary && summary.warning > 0
                ? `${summary.warning} ticket${summary.warning === 1 ? "" : "s"} on warning`
                : "Your paper book is being watched"}
          </h2>
          <p className="mt-1 text-[12px] leading-relaxed text-mute">
            {summary
              ? `${summary.active} open paper ticket${summary.active === 1 ? "" : "s"} · marked to live Hyperliquid / Yahoo prices · holders checked on Centaur's position book.`
              : "Loading live marks…"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setLoading(true);
              void load();
            }}
            disabled={loading}
            aria-label="Refresh book monitor"
            className="inline-flex items-center gap-1.5 rounded-full border border-line px-3.5 py-2 text-[12px] font-medium text-fg transition hover:border-line2 disabled:opacity-60"
          >
            <RefreshCw className={cx("h-3.5 w-3.5", loading && "animate-spin")} />
            {data ? `Updated ${fmtUtcDateTime(data.generatedAt).replace(" UTC", "")}` : "Refresh"}
          </button>
          {onOpenAlerts ? (
            <button
              type="button"
              onClick={onOpenAlerts}
              className="inline-flex items-center gap-1.5 rounded-full border border-line px-3.5 py-2 text-[12px] font-medium text-fg transition hover:border-line2"
            >
              <Bell className="h-3.5 w-3.5 text-[#5b48f5]" /> Alerts
            </button>
          ) : null}
        </div>
      </div>

      {/* Summary strip */}
      {summary && (
        <div className="grid grid-cols-2 gap-px bg-line sm:grid-cols-4">
          <div className="bg-panel px-4 py-3 sm:px-5">
            <div className="font-mono text-[9px] uppercase tracking-[0.12em] text-mute">Open tickets</div>
            <div className="mt-1 font-display text-[24px] font-bold leading-none text-fg">
              {summary.active}
            </div>
            <div className="mt-1 text-[11px] text-mute">
              {summary.armed} armed · {summary.warning} warning · {summary.triggered} fired
            </div>
          </div>
          <div className="bg-panel px-4 py-3 sm:px-5">
            <div className="font-mono text-[9px] uppercase tracking-[0.12em] text-mute">
              Avg paper return since lock
            </div>
            <div className={cx("mt-1 font-display text-[24px] font-bold leading-none", returnTone(summary.avgReturnPct))}>
              {summary.avgReturnPct != null ? fmtPct(summary.avgReturnPct, 2) : "—"}
            </div>
            <div className="mt-1 text-[11px] text-mute">
              {summary.pricedTickets} priced ticket{summary.pricedTickets === 1 ? "" : "s"} · paper only
            </div>
          </div>
          <div className="bg-panel px-4 py-3 sm:px-5">
            <div className="font-mono text-[9px] uppercase tracking-[0.12em] text-mute">Closed</div>
            <div className="mt-1 font-display text-[24px] font-bold leading-none text-fg">{summary.closed}</div>
            <div className="mt-1 text-[11px] text-mute">tracked in your paper record</div>
          </div>
          <div className="bg-panel px-4 py-3 sm:px-5">
            <div className="font-mono text-[9px] uppercase tracking-[0.12em] text-mute">New alerts</div>
            <div className="mt-1 font-display text-[24px] font-bold leading-none text-[#5b48f5]">
              {data?.alerts.filter((a) => !a.read).length ?? 0}
            </div>
            <div className="mt-1 text-[11px] text-mute">
              {data?.alerts[0] ? truncate(data.alerts[0].title, 38) : "No alerts yet"}
            </div>
          </div>
        </div>
      )}

      {error && (
        <div className="mx-4 mt-4 flex items-start gap-2 rounded-[18px] bg-[#fff1f2] px-3.5 py-3 text-[12px] text-[#b8324f] sm:mx-5">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>Live book monitor: {error}</span>
        </div>
      )}
      {loading && !data && (
        <div className="grid gap-3 p-4 sm:p-5 md:grid-cols-2">
          {[0, 1].map((i) => (
            <div key={i} className="h-[196px] animate-pulse rounded-[22px] bg-panel2" />
          ))}
        </div>
      )}

      {/* Ticket cards */}
      {active.length > 0 && (
        <div className="grid gap-3 p-4 sm:p-5 md:grid-cols-2">
          {active.map((view) => {
            const t = view.ticket;
            const stillIn = view.initialHoldingStillIn;
            const initialHolding = t.initialHoldingBackerIds?.length ?? t.initialHoldingCount ?? 0;
            const triggered = t.status === "KILL_SWITCH_TRIGGERED";
            return (
              <article
                key={t.id}
                className={cx(
                  "rounded-[22px] border bg-white p-4",
                  triggered
                    ? "border-[#ef4468]/35 shadow-[0_18px_40px_-26px_rgba(210,60,80,0.55)]"
                    : t.status === "WARNING"
                      ? "border-[#dd8b05]/35"
                      : "border-line",
                )}
              >
                <div className="flex items-start gap-3">
                  <TickerTile symbol={t.assetSymbol} size="md" />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="font-display text-[17px] font-bold leading-none tracking-tight text-fg">
                        {t.assetSymbol}
                      </span>
                      <SideBadge side={t.direction} />
                      <span className="truncate text-[11.5px] text-mute">{t.assetName}</span>
                    </div>
                    <div className="mt-1 font-mono text-[9.5px] text-mute">
                      Paper · armed {fmtUtcDateTime(t.createdAt)} · {t.leadBackerName !== "—" ? `lead ${t.leadBackerName}` : "no lead backer"}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className={cx("font-display text-[20px] font-bold leading-none tracking-tight", returnTone(view.returnSinceLockPct))}>
                      {view.returnSinceLockPct != null ? fmtPct(view.returnSinceLockPct, 2) : "—"}
                    </div>
                    <div className="mt-1 font-mono text-[8.5px] uppercase tracking-[0.08em] text-mute">paper since lock</div>
                  </div>
                </div>

                <p className="mt-2.5 line-clamp-1 text-[12.5px] font-medium text-fg">{t.thesisTitle}</p>

                {/* Marks row */}
                <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[10px] text-mute">
                  <span>
                    now <b className="font-semibold text-fg">{view.livePrice != null ? fmtMoney(view.livePrice) : "—"}</b>
                    {view.priceSource ? ` (${view.priceSource})` : ""}
                  </span>
                  <span>
                    lock <b className="font-semibold text-fg">{view.entryPriceAtLock != null ? fmtMoney(view.entryPriceAtLock) : "—"}</b>
                    {view.entrySource && view.entrySource !== "lock snapshot" && view.entrySource !== "live quote at arm"
                      ? " (arm-time 1h close)"
                      : ""}
                  </span>
                  {view.positionsAsset && view.positionsAsset.totalOpen > 0 ? (
                    <span>
                      book <b className="font-semibold text-fg">{view.positionsAsset.openLongCount}L/{view.positionsAsset.openShortCount}S</b> · {view.positionsAsset.distinctHolders} holders
                    </span>
                  ) : null}
                </div>

                {/* Holdings check */}
                <div className="mt-3 rounded-[16px] bg-[#f7f6fb] px-3.5 py-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11.5px] font-semibold text-fg">
                      {stillIn != null
                        ? `${stillIn}/${initialHolding} backers who held at lock still show an open ${t.direction} position`
                        : `${t.currentHoldingCount}/${t.initialHoldingCount} backers holding at last sync`}
                    </span>
                    <StatusPill status={t.status} />
                  </div>
                  {stillIn != null && initialHolding > 0 ? (
                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#e9e6f2]">
                      <div
                        className="h-full rounded-full bg-[#0fa875]"
                        style={{ width: `${Math.min(100, (stillIn / initialHolding) * 100)}%` }}
                      />
                    </div>
                  ) : null}
                  {view.exitedBackerIds.length > 0 ? (
                    <p className="mt-1.5 text-[11px] leading-snug text-[#a66504]">
                      {view.exitedBackerIds.length} lock holder{view.exitedBackerIds.length === 1 ? "" : "s"} no
                      longer show an open position on Centaur&apos;s book.
                    </p>
                  ) : stillIn != null ? (
                    <p className="mt-1.5 text-[11px] leading-snug text-[#0a7a57]">
                      No holder has dropped out of Centaur&apos;s open-position book for this side.
                    </p>
                  ) : null}
                </div>

                {/* Wrong-if + reasons */}
                <div className="mt-2.5 flex items-start gap-1.5 text-[11.5px] leading-snug text-[#8f2a42]">
                  <Target className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#d23c50]" />
                  <span className="line-clamp-2">
                    <span className="font-semibold">Breaks if:</span> {t.wrongIf}
                  </span>
                </div>

                {triggered && t.triggeredReasons.length > 0 ? (
                  <div className="mt-2.5 rounded-[14px] bg-[#fff1f2] px-3 py-2 text-[11.5px] leading-snug text-[#8f2a42]">
                    <div className="flex items-center gap-1.5 font-semibold text-[#d23c50]">
                      <ShieldAlert className="h-3.5 w-3.5" /> Kill-switch fired
                    </div>
                    <ul className="mt-1 space-y-0.5">
                      {t.triggeredReasons.slice(0, 2).map((r, i) => (
                        <li key={i}>• {truncate(r, 150)}</li>
                      ))}
                    </ul>
                  </div>
                ) : t.warnings.length > 0 ? (
                  <div className="mt-2.5 rounded-[14px] bg-[#dd8b05]/10 px-3 py-2 text-[11.5px] leading-snug text-[#8a5c04]">
                    {t.warnings.slice(0, 2).map((w, i) => (
                      <div key={i}>• {truncate(w, 140)}</div>
                    ))}
                  </div>
                ) : null}

                {syncNote?.id === t.id ? (
                  <div
                    className={cx(
                      "mt-2.5 rounded-[14px] px-3 py-2 text-[11.5px] leading-snug",
                      syncNote.tone === "ok" ? "bg-[#0fa875]/10 text-[#0a7a57]" : "bg-[#fff1f2] text-[#b8324f]",
                    )}
                  >
                    {truncate(syncNote.text, 200)}
                  </div>
                ) : null}

                <div className="mt-3.5 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void syncTicket(view)}
                    disabled={syncing !== null}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#5b48f5] px-3.5 py-2 text-[12px] font-semibold text-white transition hover:bg-[#4a38e0] disabled:opacity-60"
                  >
                    {syncing === t.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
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
                    Full ticket <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Activity tape: alerts + webhook deliveries */}
      {data && (data.alerts.length > 0 || data.webhookEvents.length > 0 || data.degraded.length > 0) && (
        <div className="grid gap-0 border-t border-line lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:divide-x lg:divide-line">
          <div className="px-4 py-4 sm:px-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 font-mono text-[9.5px] font-semibold uppercase tracking-[0.12em] text-mute">
                <Bell className="h-3 w-3 text-[#5b48f5]" /> Alerts
              </div>
              <span className="font-mono text-[9px] uppercase tracking-[0.08em] text-mute">
                in-app + Telegram when configured
              </span>
            </div>
            {data.alerts.length === 0 ? (
              <p className="mt-2 text-[12px] leading-relaxed text-mute">
                No alerts yet. Arm a ticket, hit Sync live, or wait for a signed Centaur webhook — every
                status change appears here.
              </p>
            ) : (
              <ul className="mt-2 space-y-2">
                {data.alerts.slice(0, 4).map((a) => (
                  <li key={a.id} className="flex items-start gap-2.5">
                    <span className={cx("mt-0.5 shrink-0 rounded-full px-2 py-0.5 font-mono text-[8.5px] font-bold uppercase leading-none tracking-[0.06em]", alertTone(a.kind))}>
                      {a.kind.replace(/_/g, " ")}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[12px] font-semibold leading-snug text-fg">{a.title}</span>
                      <span className="mt-0.5 line-clamp-1 block text-[11.5px] leading-snug text-mute">{a.body}</span>
                    </span>
                    <span className="shrink-0 font-mono text-[9.5px] text-mute">{fmtUtcDateTime(a.createdAt).replace(" UTC", "")}</span>
                  </li>
                ))}
              </ul>
            )}
            {data.degraded.length > 0 && (
              <p className="mt-2.5 text-[11px] leading-relaxed text-[#a66504]">
                Note: {data.degraded.slice(0, 2).join(" ")}
              </p>
            )}
          </div>
          <div className="border-t border-line px-4 py-4 sm:px-5 lg:border-t-0">
            <div className="flex items-center gap-1.5 font-mono text-[9.5px] font-semibold uppercase tracking-[0.12em] text-mute">
              <Radio className="h-3 w-3 text-[#5b48f5]" /> Centaur webhook deliveries
            </div>
            {data.webhookEvents.length === 0 ? (
              <p className="mt-2 text-[12px] leading-relaxed text-mute">
                No signed webhook deliveries recorded yet. Sync live over REST is the primary check;
                signed <span className="font-mono text-[11px]">thesis.ended</span> events auto-fire matching tickets.
              </p>
            ) : (
              <ul className="mt-2 space-y-1.5">
                {data.webhookEvents.slice(0, 4).map((ev) => (
                  <li key={ev.id} className="flex items-center gap-2 text-[11.5px]">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#0a8a63]" />
                    <span className="truncate font-mono text-[10.5px] font-medium text-fg">{ev.type}</span>
                    <span className="truncate text-mute">{ev.summary}</span>
                    <span className="ml-auto shrink-0 font-mono text-[9.5px] text-mute">
                      <Clock className="mr-1 inline h-3 w-3" />
                      {fmtUtcDateTime(ev.receivedAt).replace(" UTC", "")}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
