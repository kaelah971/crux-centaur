"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  Beaker,
  CheckCircle2,
  ChevronDown,
  ListChecks,
  Loader2,
  Radar,
  RefreshCw,
  ShieldAlert,
  Swords,
  Target,
  X,
  XCircle,
} from "lucide-react";
import type { KillSwitchEvaluation, WatchbookTicket } from "@/lib/types";
import { plainCopy } from "@/lib/copy";
import { simulateExodus } from "@/lib/crux-engine";
import { fmtMoney, fmtUtcDateTime, signed, truncate } from "@/lib/format";
import {
  ProgressBar,
  SideBadge,
  StatusPill,
  TickerTile,
  cx,
} from "./ui";

type Action = "sync" | "close" | "manual_wrong_if";
const STATUS_TEXT: Record<WatchbookTicket["status"], string> = {
  ARMED: "Tracking",
  WARNING: "Review",
  KILL_SWITCH_TRIGGERED: "Exit triggered",
  CLOSED: "Closed",
};
type Feedback = { tone: "ok" | "err"; text: string };
type StressResult = {
  evaluation: KillSwitchEvaluation;
  exitCount: number;
  eligibleCount: number;
  exitPct: number;
};

export function WatchbookClient({
  initialTickets,
  embedded = false,
}: {
  initialTickets: WatchbookTicket[];
  embedded?: boolean;
}) {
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
          ? `Synced live — ${STATUS_TEXT[json.ticket.status as WatchbookTicket["status"]]}. ${json.entry.summary}`
          : e
            ? `Synced live: ${STATUS_TEXT[json.ticket.status as WatchbookTicket["status"]]} · ${e.currentBackerCount}/${e.initialBackerCount} backers · ${e.currentHoldingCount}/${e.initialHoldingCount} holding.`
            : `Synced live: ${STATUS_TEXT[json.ticket.status as WatchbookTicket["status"]]}.`;
        setFeedback((prev) => ({ ...prev, [ticket.id]: { tone: "ok", text } }));
      } else if (action === "manual_wrong_if") {
        setFeedback((prev) => ({
          ...prev,
          [ticket.id]: {
            tone: "ok",
            text: json.entry
              ? "Invalidation confirmed by you — exit triggered and logged."
              : "Recorded — this position had already triggered.",
          },
        }));
      } else {
        setFeedback((prev) => ({
          ...prev,
          [ticket.id]: { tone: "ok", text: "Position closed and logged to the decision log." },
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
      label: "Tracking",
      value: counts.ARMED,
      hint: "Watching live state",
      tone: counts.ARMED > 0 ? "text-[#0a9468]" : "text-mute",
    },
    {
      label: "Review",
      value: counts.WARNING,
      hint: "Early attrition",
      tone: counts.WARNING > 0 ? "text-[#bd7704]" : "text-mute",
    },
    {
      label: "Triggered",
      value: counts.KILL_SWITCH_TRIGGERED,
      hint: "Exit review needed",
      tone: counts.KILL_SWITCH_TRIGGERED > 0 ? "text-[#dc2f55]" : "text-mute",
    },
    {
      label: "Closed",
      value: counts.CLOSED,
      hint: "Archived",
      tone: "text-[#5e5b71]",
    },
  ];

  return (
    <div className={embedded ? "space-y-4" : "mx-auto max-w-[1180px] px-4 pb-10 pt-4 sm:px-6 lg:px-8 lg:pt-8"}>
      {/* Header */}
      {!embedded && (
        <div className="flex items-start justify-between gap-3">
          <div>
            <h1 className="font-display text-[28px] font-bold tracking-tight text-fg sm:text-[32px]">
              Paper portfolio
            </h1>
            <p className="mt-1 max-w-md text-[13px] leading-relaxed text-mute">
              Theses you&apos;re tracking. CRUX flags when the reason changes.
            </p>
          </div>
          <Link
            href="/terminal"
            className="inline-flex shrink-0 items-center gap-2 rounded-full bg-[#5b48f5] px-4 py-2.5 text-[13px] font-semibold text-white shadow-hero transition hover:bg-[#4d3ce6] active:scale-95"
          >
            <Radar className="h-4 w-4" /> Open Terminal
          </Link>
        </div>
      )}

      {/* Stat tiles */}
      <div className={embedded ? "grid grid-cols-2 gap-3 sm:grid-cols-4" : "mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4"}>
        {tiles.map((tile) => (
          <div key={tile.label} className="rounded-[24px] bg-white px-4 py-4 shadow-soft">
            <div className="text-[12px] font-medium text-mute">{tile.label}</div>
            <div
              className={cx(
                "mt-1.5 font-display text-[30px] font-bold leading-none tracking-tight",
                tile.tone,
              )}
            >
              {tile.value}
            </div>
            <div className="mt-2 text-[11px] text-mute">{tile.hint}</div>
          </div>
        ))}
      </div>

      <div className="mt-4 flex items-start gap-2.5 rounded-[22px] bg-white/70 px-4 py-3 text-[12px] leading-relaxed text-mute">
        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#0fa875]" />
        <span>
          Paper portfolio only — CRUX never places orders. Flags when the thesis ends, backers
          leave, holding-backed backers exit, leadership reverses, or you confirm the invalidation
          rule.
        </span>
      </div>

      {tickets.length === 0 ? (
        <div className="mt-5 rounded-[28px] bg-white px-6 py-14 text-center shadow-soft">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#5b48f5]/[0.09] text-[#4f3ef0]">
            <Radar className="h-6 w-6" />
          </div>
          <h2 className="mt-4 font-display text-[20px] font-semibold tracking-tight text-fg">
            No paper positions yet
          </h2>
          <p className="mx-auto mt-1.5 max-w-sm text-[13px] leading-relaxed text-[#5e5b71]">
            Run a setup through the rules gate in the Terminal. When it passes, track the thesis and
            it appears here.
          </p>
          <Link
            href="/terminal"
            className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#5b48f5] px-5 py-3 text-[14px] font-semibold text-white shadow-hero"
          >
            Open Terminal <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      ) : (
        <div className="mt-5 grid gap-4 xl:grid-cols-2">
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
                  "flex flex-col rounded-[28px] bg-white p-5 shadow-soft",
                  ticket.status === "KILL_SWITCH_TRIGGERED" && "ring-1 ring-[#ef4468]/30",
                  ticket.status === "WARNING" && "ring-1 ring-[#dd8b05]/25",
                  closed && "opacity-90",
                )}
              >
                {/* Header */}
                <div className="flex items-center gap-3">
                  <TickerTile symbol={ticket.assetSymbol} size="md" />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <h3 className="font-display text-[17px] font-bold leading-none tracking-tight text-fg">
                        {ticket.assetSymbol}
                      </h3>
                      <SideBadge side={ticket.direction} />
                      <span className="truncate text-[12px] text-mute">{ticket.assetName}</span>
                    </div>
                    <div className="mt-1.5 text-[11.5px] text-mute">
                      Paper position · opened {fmtUtcDateTime(ticket.createdAt)}
                    </div>
                  </div>
                  <StatusPill status={ticket.status} />
                </div>

                {/* Thesis */}
                <h4 className="mt-3.5 font-display text-[17px] font-semibold leading-snug tracking-tight text-fg">
                  {ticket.thesisTitle}
                </h4>
                {ticket.overrideReason && (
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    <span className="rounded-full bg-[#dd8b05]/[0.13] px-2.5 py-1 text-[10.5px] font-semibold text-[#bd7704]">
                      Contrarian override
                    </span>
                    <span className="text-[11.5px] text-mute">
                      thesis #{ticket.thesisId}
                      {ticket.category ? ` · ${ticket.category}` : ""}
                    </span>
                  </div>
                )}

                {/* Invalidation rule */}
                <div className="mt-3.5 rounded-[18px] bg-[#ef4468]/[0.07] p-3.5">
                  <div className="flex items-center gap-1.5 text-[12px] font-semibold text-[#dc2f55]">
                    <Target className="h-4 w-4" /> Thesis invalidated if
                  </div>
                  <p className="mt-1.5 text-[13.5px] font-medium leading-relaxed text-fg">
                    {ticket.wrongIf}
                  </p>
                </div>

                {/* Backer integrity */}
                <div className="mt-3 rounded-[20px] bg-[#f7f6fb] p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[12.5px] font-semibold text-fg">
                      Backer integrity
                    </span>
                    <span className="text-[11px] text-mute">
                      {ticket.lastCheckedAt
                        ? `Synced ${fmtUtcDateTime(ticket.lastCheckedAt)}`
                        : "Not synced yet"}
                    </span>
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-4">
                    <div>
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-[11.5px] text-mute">Backers</span>
                        <span className="font-display text-[13px] font-bold text-fg">
                          {ticket.currentBackerCount}/{ticket.initialBackerCount}
                        </span>
                      </div>
                      <ProgressBar
                        className="mt-2"
                        value={ticket.currentBackerCount}
                        max={Math.max(ticket.initialBackerCount, 1)}
                        tone={ticket.backerAttritionPct > 0 ? "warn" : "violet"}
                      />
                      <div className="mt-1.5 text-[11px] text-mute">
                        {ticket.backerAttritionPct}% left since entry
                      </div>
                    </div>
                    <div>
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-[11.5px] text-mute">Holding</span>
                        <span className="font-display text-[13px] font-bold text-fg">
                          {ticket.currentHoldingCount}/{ticket.initialHoldingCount}
                        </span>
                      </div>
                      <ProgressBar
                        className="mt-2"
                        value={ticket.currentHoldingCount}
                        max={Math.max(ticket.initialHoldingCount, 1)}
                        tone={ticket.holdingAttritionPct > 0 ? "warn" : "alpha"}
                      />
                      <div className="mt-1.5 text-[11px] text-mute">
                        {ticket.holdingAttritionPct}% exited
                      </div>
                    </div>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px] text-mute">
                    <span>
                      Live thesis:{" "}
                      <b
                        className={cx(
                          thesisLiveGood
                            ? "text-[#0a9468]"
                            : ticket.liveEndReason
                              ? "text-[#dc2f55]"
                              : "text-[#bd7704]",
                        )}
                      >
                        {ticket.liveThesisStatus
                          ? ticket.liveThesisStatus.charAt(0).toUpperCase() +
                            ticket.liveThesisStatus.slice(1)
                          : "—"}
                        {ticket.liveEndReason ? ` · ${ticket.liveEndReason}` : ""}
                      </b>
                    </span>
                    <span>
                      Leaders at entry:{" "}
                      <b className="text-[#5e5b71]">
                        {ticket.initialSmartDirection?.toUpperCase() ?? "none"}
                      </b>
                    </span>
                  </div>
                </div>

                {/* Triggered reasons */}
                {ticket.triggeredReasons.length > 0 && (
                  <div className="mt-3 rounded-[18px] bg-[#ef4468]/[0.08] p-3.5">
                    <div className="flex items-center gap-1.5 text-[13px] font-semibold text-[#dc2f55]">
                      <ShieldAlert className="h-4 w-4" /> Exit triggered — review the position
                    </div>
                    <ul className="mt-2 space-y-1.5 text-[12.5px] leading-snug text-[#8f2a42]">
                      {ticket.triggeredReasons.map((reason, i) => (
                        <li key={i} className="break-words">
                          • {plainCopy(reason)}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Warnings */}
                {ticket.warnings.length > 0 && (
                  <div className="mt-3 rounded-[18px] bg-[#dd8b05]/[0.09] p-3.5">
                    <div className="flex items-center gap-1.5 text-[12.5px] font-semibold text-[#9a6603]">
                      <AlertTriangle className="h-4 w-4" /> Warnings
                    </div>
                    <ul className="mt-1.5 space-y-1 text-[12px] leading-snug text-[#8a5c04]">
                      {ticket.warnings.map((w, i) => (
                        <li key={i} className="break-words">
                          • {plainCopy(w)}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Collapsed details */}
                <details className="group mt-3 rounded-[20px] bg-[#f7f6fb] px-4">
                  <summary className="flex cursor-pointer items-center justify-between gap-2 py-3 text-[12.5px] font-semibold text-[#4f3ef0]">
                    More details
                    <ChevronDown className="h-4 w-4 text-mute transition group-open:rotate-180" />
                  </summary>
                  <div className="space-y-3 pb-4">
                    {ticket.mustBeTrue && (
                      <div className="rounded-[16px] bg-white p-3">
                        <div className="flex items-center gap-1.5 text-[11.5px] font-semibold text-[#0a9468]">
                          <ListChecks className="h-3.5 w-3.5" /> Must be true
                        </div>
                        <p className="mt-1 text-[12.5px] leading-relaxed text-[#5e5b71]">
                          {ticket.mustBeTrue}
                        </p>
                      </div>
                    )}
                    {ticket.debateCrux && (
                      <p className="text-[12px] leading-relaxed text-[#5e5b71]">
                        <Swords className="mr-1 inline h-3.5 w-3.5 text-[#4f3ef0]" />
                        <span className="font-semibold text-fg">Crux:</span> {ticket.debateCrux}
                      </p>
                    )}
                    <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-[11.5px]">
                      <Meta
                        k="Lead backer"
                        v={`${ticket.leadBackerName}${
                          ticket.leadWinRatePct != null && ticket.leadSampleSize != null
                            ? ` · ${ticket.leadWinRatePct.toFixed(1)}% / ${ticket.leadSampleSize}`
                            : ""
                        }`}
                      />
                      <Meta
                        k="Drift at entry"
                        v={
                          ticket.entryDriftPctAtLock != null
                            ? `${signed(ticket.entryDriftPctAtLock)}%`
                            : "No price reference"
                        }
                      />
                      <Meta
                        k="Price reference"
                        v={
                          ticket.lockedAtPrice != null
                            ? `${fmtMoney(ticket.lockedAtPrice)}${
                                ticket.averageEntryPrice != null
                                  ? ` · avg ${fmtMoney(ticket.averageEntryPrice)}`
                                  : ""
                              }`
                            : "n/a"
                        }
                      />
                      <Meta k="Attrition limit" v={`${ticket.maxBackerAttritionPct}%`} />
                      <Meta
                        k="Verdict at entry"
                        v={
                          ticket.gateVerdictAtCreation === "APPROVED"
                            ? "Approved"
                            : "Blocked · overridden"
                        }
                      />
                      {ticket.liveSmartDirection && (
                        <Meta
                          k="Leaders now"
                          v={ticket.liveSmartDirection.toUpperCase()}
                        />
                      )}
                    </div>
                    {ticket.overrideReason && (
                      <p className="rounded-[16px] bg-white px-3 py-2.5 text-[12px] leading-relaxed text-[#5e5b71]">
                        <span className="font-semibold text-fg">Override reason:</span>{" "}
                        {ticket.overrideReason}
                      </p>
                    )}
                    <p className="break-all text-[10.5px] text-mute">
                      Position {ticket.id.slice(0, 8)}… · thesis #{ticket.thesisId}
                      {ticket.centaurRequestId
                        ? ` · Centaur req ${ticket.centaurRequestId.slice(0, 8)}…`
                        : ""}
                    </p>
                  </div>
                </details>

                {/* Stress test result */}
                {stressResult && (
                  <div className="mt-3 rounded-[18px] bg-[#dd8b05]/[0.09] p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-[12.5px] font-semibold text-[#9a6603]">
                        <Beaker className="h-4 w-4" /> Stress test · simulation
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
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                    <p className="mt-1.5 text-[12.5px] leading-relaxed text-[#8a5c04]">
                      Live data unchanged. Assumes <b>{stressResult.exitCount}</b> of{" "}
                      {stressResult.eligibleCount} holding-backed backer
                      {stressResult.eligibleCount === 1 ? "" : "s"} exit ({stressResult.exitPct}% of
                      the entry snapshot) →{" "}
                      <b>
                        {stressResult.evaluation.nextStatus === "KILL_SWITCH_TRIGGERED"
                          ? "exit triggers"
                          : stressResult.evaluation.nextStatus === "WARNING"
                            ? "review flag"
                            : "still tracking"}
                      </b>
                      .
                    </p>
                    {stressResult.evaluation.triggeredReasons.length > 0 && (
                      <ul className="mt-1.5 space-y-1 text-[12px] leading-snug text-[#8a5c04]">
                        {stressResult.evaluation.triggeredReasons.map((r, i) => (
                          <li key={i} className="break-words">
                            • {plainCopy(r)}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}

                {note && (
                  <div
                    className={cx(
                      "mt-3 rounded-[18px] px-3.5 py-3 text-[12.5px] leading-relaxed",
                      note.tone === "ok"
                        ? "bg-[#0fa875]/[0.09] text-[#0a7a57]"
                        : "bg-[#ef4468]/[0.08] text-[#b8324f]",
                    )}
                  >
                    {note.text}
                  </div>
                )}

                {/* Actions */}
                {!closed ? (
                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => act(ticket, "sync")}
                      disabled={anyBusy}
                      className="inline-flex items-center gap-2 rounded-full bg-[#5b48f5] px-4 py-2.5 text-[13px] font-semibold text-white shadow-hero transition hover:bg-[#4d3ce6] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {ticketBusy === "sync" ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <RefreshCw className="h-4 w-4" />
                      )}
                      Sync live
                    </button>
                    <button
                      type="button"
                      onClick={() => runStress(ticket)}
                      disabled={anyBusy}
                      title="Deterministic what-if simulation; nothing is saved or sent to Centaur."
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#f3f1fa] px-3.5 py-2.5 text-[12.5px] font-semibold text-[#5e5b71] transition hover:bg-[#ece9f6] hover:text-fg active:scale-[0.98] disabled:opacity-60"
                    >
                      <Beaker className="h-4 w-4" /> Stress-test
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
                      title="Only confirm if the invalidation rule has actually been met."
                      className={cx(
                        "inline-flex items-center gap-1.5 rounded-full px-3.5 py-2.5 text-[12.5px] font-semibold transition active:scale-[0.98] disabled:opacity-60",
                        confirmManual === ticket.id
                          ? "bg-[#ef4468] text-white shadow-[0_10px_22px_-10px_rgba(239,68,104,0.7)]"
                          : "bg-[#ef4468]/[0.09] text-[#dc2f55] hover:bg-[#ef4468]/[0.14]",
                      )}
                    >
                      {ticketBusy === "manual_wrong_if" ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <ShieldAlert className="h-4 w-4" />
                      )}
                      {confirmManual === ticket.id
                        ? "Tap again: confirm invalidation"
                        : "Invalidation met"}
                    </button>
                    <button
                      type="button"
                      onClick={() => act(ticket, "close")}
                      disabled={anyBusy}
                      aria-label="Close position"
                      title="Close position"
                      className="ml-auto inline-flex items-center gap-1.5 rounded-full px-3 py-2.5 text-[12.5px] font-medium text-mute transition hover:bg-[#f3f1fa] hover:text-fg disabled:opacity-60"
                    >
                      {ticketBusy === "close" ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <XCircle className="h-4 w-4" />
                      )}
                      Close
                    </button>
                  </div>
                ) : (
                  <div className="mt-4 rounded-[18px] bg-[#f7f6fb] px-3.5 py-3 text-[12px] text-mute">
                    Closed {fmtUtcDateTime(ticket.closedAt)}
                    {ticket.closeNote ? ` — ${truncate(ticket.closeNote, 140)}` : ""}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

function Meta({ k, v }: { k: string; v: string }) {
  return (
    <div className="min-w-0">
      <div className="text-[10.5px] uppercase tracking-[0.08em] text-mute">{k}</div>
      <div className="mt-0.5 break-words font-medium text-fg">{v}</div>
    </div>
  );
}
