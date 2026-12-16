"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowUpRight,
  Beaker,
  CheckCircle2,
  ListChecks,
  Loader2,
  Radar,
  RefreshCw,
  ShieldAlert,
  Target,
  X,
  XCircle,
} from "lucide-react";
import type { KillSwitchEvaluation, WatchbookTicket } from "@/lib/types";
import { simulateExodus } from "@/lib/crux-engine";
import { fmtMoney, fmtUtcDateTime, signed } from "@/lib/format";
import {
  Meter,
  MonoLabel,
  RegimeBadge,
  SidePill,
  TicketStatusBadge,
  cx,
} from "./ui";

type Action = "sync" | "close" | "manual_wrong_if";
type Feedback = { tone: "ok" | "err"; text: string };
type StressResult = {
  evaluation: KillSwitchEvaluation;
  exitCount: number;
  eligibleCount: number;
  exitPct: number;
};

export function WatchbookClient({ initialTickets }: { initialTickets: WatchbookTicket[] }) {
  const router = useRouter();
  const [tickets, setTickets] = useState<WatchbookTicket[]>(initialTickets);
  const [busy, setBusy] = useState<{ id: string; action: Action } | null>(null);
  const [feedback, setFeedback] = useState<Record<string, Feedback>>({});
  const [stress, setStress] = useState<Record<string, StressResult>>({});
  const [confirmManual, setConfirmManual] = useState<string | null>(null);

  const counts = useMemo(() => {
    const c = { ARMED: 0, WARNING: 0, KILL_SWITCH_TRIGGERED: 0, CLOSED: 0 };
    for (const t of tickets) c[t.status] += 1;
    return c;
  }, [tickets]);

  async function act(ticket: WatchbookTicket, action: Action) {
    if (busy) return;
    setBusy({ id: ticket.id, action });
    setFeedback((prev) => {
      const next = { ...prev };
      delete next[ticket.id];
      return next;
    });
    try {
      const res = await fetch(`/api/tickets/${ticket.id}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.ok) {
        setFeedback((prev) => ({
          ...prev,
          [ticket.id]: {
            tone: "err",
            text: json?.error?.message ?? `Request failed (HTTP ${res.status}).`,
          },
        }));
        return;
      }
      if (json.ticket) {
        const updated = json.ticket as WatchbookTicket;
        setTickets((prev) => prev.map((t) => (t.id === ticket.id ? updated : t)));
      }
      setConfirmManual(null);
      if (action === "sync") {
        const e = json.evaluation as KillSwitchEvaluation | undefined;
        const text = json.entry
          ? `Synced live — ${json.ticket.status}. ${json.entry.summary}`
          : e
            ? `Synced live: ${json.ticket.status} · ${e.currentBackerCount}/${e.initialBackerCount} backers · ${e.currentHoldingCount}/${e.initialHoldingCount} holding.`
            : `Synced live: ${json.ticket.status}.`;
        setFeedback((prev) => ({ ...prev, [ticket.id]: { tone: "ok", text } }));
      } else if (action === "manual_wrong_if") {
        setFeedback((prev) => ({
          ...prev,
          [ticket.id]: {
            tone: "ok",
            text: json.entry
              ? "Wrong-if confirmed by you — kill-switch fired and logged to the Proof Ledger."
              : "Recorded — this ticket was already triggered.",
          },
        }));
      } else {
        setFeedback((prev) => ({
          ...prev,
          [ticket.id]: { tone: "ok", text: "Ticket closed and logged to the Proof Ledger." },
        }));
      }
      router.refresh();
    } catch (err) {
      setFeedback((prev) => ({
        ...prev,
        [ticket.id]: {
          tone: "err",
          text: err instanceof Error ? err.message : "Network error.",
        },
      }));
    } finally {
      setBusy(null);
    }
  }

  function runStress(ticket: WatchbookTicket) {
    const result = simulateExodus({ ticket });
    setStress((prev) => ({ ...prev, [ticket.id]: result }));
  }

  const tiles: { label: string; value: number; hint: string; tone: string }[] = [
    {
      label: "Armed",
      value: counts.ARMED,
      hint: "watching live state",
      tone: counts.ARMED > 0 ? "text-alpha" : "text-mute",
    },
    {
      label: "Warning",
      value: counts.WARNING,
      hint: "early attrition / stale",
      tone: counts.WARNING > 0 ? "text-warn" : "text-mute",
    },
    {
      label: "Kill-switch fired",
      value: counts.KILL_SWITCH_TRIGGERED,
      hint: "exit review required",
      tone: counts.KILL_SWITCH_TRIGGERED > 0 ? "text-trap" : "text-mute",
    },
    {
      label: "Closed",
      value: counts.CLOSED,
      hint: "archived tickets",
      tone: "text-dim",
    },
  ];

  return (
    <main className="mx-auto max-w-[1500px] px-4 py-6 lg:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <MonoLabel>Kill-switch watchbook</MonoLabel>
          <h1 className="mt-1.5 font-display text-2xl font-semibold tracking-tight text-fg sm:text-[28px]">
            Armed theses &amp; invalidation monitors
          </h1>
          <p className="mt-1.5 max-w-2xl text-[13px] leading-relaxed text-dim">
            Every ticket is a paper watch on one thesis. <span className="text-fg">Sync live</span>{" "}
            re-reads Centaur&apos;s thesis, backers and leadership direction, then decides whether
            your kill-switch fires.
          </p>
        </div>
        <Link
          href="/app"
          className="inline-flex items-center gap-1.5 rounded-lg border border-line2 bg-white/[0.04] px-3 py-2 text-[12.5px] font-medium text-fg transition hover:bg-white/[0.08]"
        >
          <Radar className="h-3.5 w-3.5 text-brand" /> Scan the Radar
          <ArrowUpRight className="h-3.5 w-3.5 text-mute" />
        </Link>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {tiles.map((tile) => (
          <div key={tile.label} className="rounded-xl border border-line bg-panel/70 px-3.5 py-3">
            <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-mute">
              {tile.label}
            </div>
            <div className={cx("mt-1 font-display text-[26px] font-bold leading-none", tile.tone)}>
              {tile.value}
            </div>
            <div className="mt-1 text-[11px] text-mute">{tile.hint}</div>
          </div>
        ))}
      </div>

      <div className="mt-4 flex items-start gap-2 rounded-xl border border-line bg-panel2/40 px-3.5 py-2.5 text-[11.5px] leading-relaxed text-mute">
        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-alpha/80" />
        <span>
          Paper tickets only — CRUX never places orders. At arm time CRUX snapshots the backer
          count, the backers who hold an open position, the leadership direction and your attrition
          limit. Triggers: thesis ended (invalidated / expired / target hit / played out), backer
          exodus ≥ your limit, holding-backed backers exiting ≥ your limit, leadership reversal, or
          your own confirmation that the wrong-if happened.
        </span>
      </div>

      {tickets.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-line2 bg-panel/50 px-6 py-14 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-line2 bg-panel2 text-brand">
            <Radar className="h-5 w-5" />
          </div>
          <h2 className="mt-4 font-display text-lg font-semibold text-fg">
            No kill-switch tickets armed yet
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-[13px] leading-relaxed text-dim">
            Run a setup through the gate on the Radar. When a thesis passes your guardrails (or you
            log a documented override), arm it here and CRUX will watch its invalidation conditions.
          </p>
          <Link
            href="/app"
            className="mt-4 inline-flex items-center gap-2 rounded-lg bg-brand px-3.5 py-2.5 text-[13px] font-semibold text-[#0a0d12] transition hover:bg-[#e2ff90]"
          >
            <Radar className="h-4 w-4" /> Open Radar &amp; Gate
          </Link>
        </div>
      ) : (
        <div className="mt-5 grid gap-4 lg:grid-cols-2">
          {tickets.map((ticket) => {
            const ticketBusy = busy?.id === ticket.id ? busy.action : null;
            const anyBusy = busy !== null;
            const stressResult = stress[ticket.id];
            const note = feedback[ticket.id];
            const closed = ticket.status === "CLOSED";
            const thesisLiveGood =
              !ticket.liveEndReason &&
              (ticket.liveThesisStatus === "active" || ticket.liveThesisStatus === "emerging");
            return (
              <article
                key={ticket.id}
                className={cx(
                  "flex flex-col rounded-[28px] border bg-panel/80 p-4 shadow-[0_16px_50px_-28px_rgba(0,0,0,0.8)] sm:p-5",
                  ticket.status === "KILL_SWITCH_TRIGGERED"
                    ? "border-trap/45 shadow-[0_0_0_1px_rgba(255,93,115,0.08)]"
                    : ticket.status === "WARNING"
                      ? "border-warn/35"
                      : ticket.status === "CLOSED"
                        ? "border-line opacity-85"
                        : "border-line",
                )}
              >
                <div className="flex flex-wrap items-start gap-3">
                  <div className="flex h-10 min-w-10 items-center justify-center rounded-xl border border-line2 bg-panel2 px-2 font-mono text-[11px] font-bold text-fg">
                    {ticket.assetSymbol.slice(0, 6)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-display text-[17px] font-semibold leading-none text-fg">
                        {ticket.assetSymbol}
                      </h3>
                      <span className="truncate text-[12px] text-mute">{ticket.assetName}</span>
                      <SidePill side={ticket.direction} />
                      <TicketStatusBadge status={ticket.status} />
                    </div>
                    <div className="mt-1.5 font-mono text-[9.5px] uppercase tracking-[0.12em] text-mute">
                      Paper ticket · live Centaur data · armed {fmtUtcDateTime(ticket.createdAt)}
                    </div>
                  </div>
                </div>

                <div className="mt-3.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <RegimeBadge regime={ticket.regimeAtLock} short />
                    <span className="font-mono text-[10px] text-mute">
                      thesis #{ticket.thesisId}
                      {ticket.category ? ` · ${ticket.category}` : ""}
                      {ticket.horizon ? ` · ${ticket.horizon}` : ""}
                    </span>
                    {ticket.overrideReason && (
                      <span className="rounded-md border border-warn/35 bg-warn/10 px-1.5 py-0.5 font-mono text-[9.5px] font-semibold uppercase tracking-wider text-warn">
                        Contrarian override
                      </span>
                    )}
                  </div>
                  <h4 className="mt-2 font-display text-[15px] font-semibold leading-snug text-fg">
                    {ticket.thesisTitle}
                  </h4>
                </div>

                <div className="mt-3 grid gap-2">
                  <div className="rounded-lg border border-trap/35 bg-trap/[0.06] p-2.5">
                    <div className="flex items-center gap-1.5">
                      <Target className="h-3.5 w-3.5 text-trap" />
                      <MonoLabel className="text-[#ff93a2]">Wrong-if · kill-switch trigger</MonoLabel>
                    </div>
                    <p className="mt-1 text-[12.5px] font-medium leading-relaxed text-fg">
                      {ticket.wrongIf}
                    </p>
                  </div>
                  {ticket.mustBeTrue && (
                    <div className="rounded-lg border border-line bg-ink/40 p-2.5">
                      <div className="flex items-center gap-1.5">
                        <ListChecks className="h-3.5 w-3.5 text-alpha" />
                        <MonoLabel className="text-alpha/80">Must be true</MonoLabel>
                      </div>
                      <p className="mt-1 text-[12px] leading-relaxed text-dim">{ticket.mustBeTrue}</p>
                    </div>
                  )}
                  {ticket.debateCrux && (
                    <p className="text-[11px] leading-relaxed text-mute">
                      <span className="font-mono uppercase tracking-wider text-info/80">Crux:</span>{" "}
                      {ticket.debateCrux}
                    </p>
                  )}
                </div>

                <div className="mt-3.5 rounded-xl border border-line bg-panel2/50 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <MonoLabel>Backer integrity · snapshot vs live</MonoLabel>
                    <span className="font-mono text-[10px] text-mute">
                      {ticket.lastCheckedAt
                        ? `checked ${fmtUtcDateTime(ticket.lastCheckedAt)}`
                        : "not synced yet"}
                    </span>
                  </div>
                  <div className="mt-2.5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <div className="flex items-baseline justify-between gap-2 font-mono text-[10.5px]">
                        <span className="uppercase tracking-wider text-mute">Backers</span>
                        <span className="text-fg">
                          {ticket.currentBackerCount} / {ticket.initialBackerCount}{" "}
                          <span className="text-mute">· {ticket.backerAttritionPct}% left</span>
                        </span>
                      </div>
                      <Meter
                        className="mt-1.5"
                        value={ticket.currentBackerCount}
                        max={Math.max(ticket.initialBackerCount, 1)}
                        tone={ticket.backerAttritionPct > 0 ? "warn" : "alpha"}
                      />
                    </div>
                    <div>
                      <div className="flex items-baseline justify-between gap-2 font-mono text-[10.5px]">
                        <span className="uppercase tracking-wider text-mute">Holding</span>
                        <span className="text-fg">
                          {ticket.currentHoldingCount} / {ticket.initialHoldingCount}{" "}
                          <span className="text-mute">· {ticket.holdingAttritionPct}% exited</span>
                        </span>
                      </div>
                      <Meter
                        className="mt-1.5"
                        value={ticket.currentHoldingCount}
                        max={Math.max(ticket.initialHoldingCount, 1)}
                        tone={ticket.holdingAttritionPct > 0 ? "warn" : "alpha"}
                      />
                    </div>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 font-mono text-[10px] text-mute">
                    <span>
                      live thesis:{" "}
                      <b className={thesisLiveGood ? "text-alpha" : ticket.liveEndReason ? "text-trap" : "text-warn"}>
                        {ticket.liveThesisStatus?.toUpperCase() ?? "—"}
                        {ticket.liveEndReason ? ` · ${ticket.liveEndReason}` : ""}
                      </b>
                    </span>
                    <span>
                      · leaders at lock:{" "}
                      <b className="text-dim">
                        {ticket.initialSmartDirection?.toUpperCase() ?? "none"}
                      </b>
                    </span>
                    <span>
                      · leaders now:{" "}
                      <b className="text-dim">{ticket.liveSmartDirection?.toUpperCase() ?? "none"}</b>
                    </span>
                  </div>
                </div>

                {ticket.triggeredReasons.length > 0 && (
                  <div className="mt-3 rounded-lg border border-trap/40 bg-trap/[0.08] p-2.5">
                    <div className="flex items-center gap-1.5 text-[12px] font-semibold text-[#ff93a2]">
                      <ShieldAlert className="h-4 w-4" /> Kill-switch fired — exit review required
                    </div>
                    <ul className="mt-1.5 space-y-1 text-[11.5px] leading-snug text-[#ffd0d6]">
                      {ticket.triggeredReasons.map((reason, i) => (
                        <li key={i} className="flex gap-1.5">
                          <span className="text-trap">▸</span>
                          <span className="break-words">{reason}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {ticket.warnings.length > 0 && (
                  <div className="mt-3 rounded-lg border border-warn/30 bg-warn/[0.05] p-2.5">
                    <div className="flex items-center gap-1.5 text-[11.5px] font-semibold text-warn">
                      <AlertTriangle className="h-3.5 w-3.5" /> Warnings
                    </div>
                    <ul className="mt-1 space-y-0.5 text-[11px] leading-snug text-[#f3d9a4]">
                      {ticket.warnings.map((w, i) => (
                        <li key={i} className="break-words">
                          · {w}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="mt-3 grid grid-cols-1 gap-x-4 gap-y-1 font-mono text-[10px] text-mute sm:grid-cols-2">
                  <span>
                    LEAD BACKER{" "}
                    <b className="text-dim">
                      {ticket.leadBackerName}
                      {ticket.leadWinRatePct != null && ticket.leadSampleSize != null
                        ? ` · ${ticket.leadWinRatePct.toFixed(1)}% / ${ticket.leadSampleSize} scored`
                        : ""}
                    </b>
                  </span>
                  <span>
                    DRIFT AT LOCK{" "}
                    <b className="text-dim">
                      {ticket.entryDriftPctAtLock != null
                        ? `${signed(ticket.entryDriftPctAtLock)}%`
                        : "no reference"}
                    </b>
                  </span>
                  <span>
                    PRICE REF{" "}
                    <b className="text-dim">
                      {ticket.lockedAtPrice != null ? fmtMoney(ticket.lockedAtPrice) : "n/a"}
                      {ticket.averageEntryPrice != null
                        ? ` · avg entry ${fmtMoney(ticket.averageEntryPrice)}`
                        : ""}
                    </b>
                  </span>
                  <span>
                    ATTRITION LIMIT <b className="text-dim">{ticket.maxBackerAttritionPct}%</b>
                  </span>
                  <span>
                    VERDICT AT LOCK{" "}
                    <b
                      className={
                        ticket.gateVerdictAtCreation === "APPROVED" ? "text-alpha" : "text-warn"
                      }
                    >
                      {ticket.gateVerdictAtCreation === "APPROVED"
                        ? "APPROVED"
                        : "BLOCKED · OVERRIDDEN"}
                    </b>
                  </span>
                  {ticket.centaurRequestId && (
                    <span title={ticket.centaurRequestId}>
                      REQ <b className="text-dim">{ticket.centaurRequestId.slice(0, 8)}…</b>
                    </span>
                  )}
                </div>

                {ticket.overrideReason && (
                  <p className="mt-2 rounded-lg border border-warn/25 bg-warn/[0.04] px-2.5 py-2 text-[11.5px] leading-relaxed text-[#f3d9a4]">
                    <span className="font-mono text-[10px] uppercase tracking-wider text-warn/85">
                      Override reason:
                    </span>{" "}
                    {ticket.overrideReason}
                  </p>
                )}

                {stressResult && (
                  <div className="mt-3 rounded-lg border border-warn/35 bg-warn/[0.06] p-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-[11.5px] font-semibold text-warn">
                        <Beaker className="h-3.5 w-3.5" /> Simulated stress test — live data
                        unchanged
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setStress((prev) => {
                            const next = { ...prev };
                            delete next[ticket.id];
                            return next;
                          })
                        }
                        aria-label="Dismiss stress test result"
                        className="text-mute transition hover:text-fg"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <p className="mt-1 text-[11.5px] leading-relaxed text-[#f3d9a4]">
                      Assumes <b>{stressResult.exitCount}</b> of {stressResult.eligibleCount}{" "}
                      holding-backed backer{stressResult.eligibleCount === 1 ? "" : "s"} exit (
                      {stressResult.exitPct}% of the lock snapshot). Deterministic result:{" "}
                      <b className="font-mono">
                        {stressResult.evaluation.nextStatus === "KILL_SWITCH_TRIGGERED"
                          ? "KILL_SWITCH_TRIGGERED"
                          : stressResult.evaluation.nextStatus}
                      </b>
                    </p>
                    {stressResult.evaluation.triggeredReasons.length > 0 && (
                      <ul className="mt-1.5 space-y-0.5 text-[11px] leading-snug text-[#f3d9a4]">
                        {stressResult.evaluation.triggeredReasons.map((r, i) => (
                          <li key={i} className="break-words">
                            ▸ {r}
                          </li>
                        ))}
                      </ul>
                    )}
                    {stressResult.evaluation.triggeredReasons.length === 0 && (
                      <p className="mt-1 text-[11px] text-[#f3d9a4]">
                        No trigger — the simulated exodus stayed under your{" "}
                        {ticket.maxBackerAttritionPct}% threshold.
                      </p>
                    )}
                  </div>
                )}

                {note && (
                  <div
                    className={cx(
                      "mt-3 rounded-lg border px-2.5 py-2 text-[11.5px] leading-relaxed",
                      note.tone === "ok"
                        ? "border-alpha/30 bg-alpha/[0.07] text-[#a9f2d6]"
                        : "border-trap/35 bg-trap/[0.08] text-[#ffb3bd]",
                    )}
                  >
                    {note.text}
                  </div>
                )}

                {!closed ? (
                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => act(ticket, "sync")}
                      disabled={anyBusy}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-3 py-2 text-[12px] font-semibold text-[#0a0d12] transition hover:bg-[#e2ff90] disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {ticketBusy === "sync" ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <RefreshCw className="h-3.5 w-3.5" />
                      )}
                      Sync live
                    </button>
                    <button
                      type="button"
                      onClick={() => runStress(ticket)}
                      disabled={anyBusy}
                      title="Deterministic what-if simulation; nothing is saved or sent to Centaur."
                      className="inline-flex items-center gap-1.5 rounded-lg border border-line2 bg-white/[0.03] px-3 py-2 text-[12px] font-medium text-dim transition hover:bg-white/[0.07] hover:text-fg disabled:opacity-60"
                    >
                      <Beaker className="h-3.5 w-3.5" /> Stress-test
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (confirmManual === ticket.id) {
                          act(ticket, "manual_wrong_if");
                        } else {
                          setConfirmManual(ticket.id);
                        }
                      }}
                      disabled={anyBusy}
                      title="Only confirm if the wrong-if condition actually happened."
                      className={cx(
                        "inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-[12px] font-medium transition disabled:opacity-60",
                        confirmManual === ticket.id
                          ? "border-trap/60 bg-trap/15 text-[#ffb3bd]"
                          : "border-trap/30 text-[#ff9aa8] hover:bg-trap/[0.08]",
                      )}
                    >
                      {ticketBusy === "manual_wrong_if" ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <ShieldAlert className="h-3.5 w-3.5" />
                      )}
                      {confirmManual === ticket.id ? "Click again: wrong-if hit" : "Confirm wrong-if hit"}
                    </button>
                    <button
                      type="button"
                      onClick={() => act(ticket, "close")}
                      disabled={anyBusy}
                      className="ml-auto inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-2 text-[12px] font-medium text-mute transition hover:border-line2 hover:text-fg disabled:opacity-60"
                    >
                      {ticketBusy === "close" ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <XCircle className="h-3.5 w-3.5" />
                      )}
                      Close ticket
                    </button>
                  </div>
                ) : (
                  <div className="mt-4 rounded-lg border border-line bg-white/[0.02] px-3 py-2 font-mono text-[10.5px] text-mute">
                    Ticket closed {fmtUtcDateTime(ticket.closedAt)}
                    {ticket.closeNote ? ` — ${ticket.closeNote}` : ""}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}
