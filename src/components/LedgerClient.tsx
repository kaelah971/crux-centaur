"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Archive,
  Ban,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  ExternalLink,
  FileImage,
  Gavel,
  Radar,
  Radio,
  ShieldAlert,
  XCircle,
} from "lucide-react";
import type {
  GraveyardItem,
  LedgerActionType,
  LedgerPageData,
  ProofLedgerEntry,
  WebhookEventLog,
} from "@/lib/types";
import { plainCopy } from "@/lib/copy";
import { fmtUtcDate, fmtUtcDateTime, safeUrl, signed, truncate } from "@/lib/format";
import {
  ACTION_LABEL,
  ACTION_STYLE,
  SideBadge,
  cx,
  filterPill,
} from "./ui";

type Filter = "ALL" | LedgerActionType;

const ACTION_FILTERS: { key: Filter; label: string }[] = [
  { key: "ALL", label: "All" },
  { key: "TRAP_BLOCKED", label: "Blocked" },
  { key: "TICKET_APPROVED", label: "Approved" },
  { key: "CONTRARIAN_OVERRIDE", label: "Override" },
  { key: "KILL_SWITCH_FIRED", label: "Exit triggered" },
  { key: "TICKET_CLOSED", label: "Closed" },
];

const END_TONE: Record<string, string> = {
  invalidated: "bg-[#ef4468]/[0.1] text-[#dc2f55]",
  played_out: "bg-[#dd8b05]/[0.13] text-[#bd7704]",
  target_hit: "bg-[#0fa875]/[0.11] text-[#0a9468]",
  expired: "bg-[#17151f]/[0.06] text-[#5e5b71]",
};

function actionIcon(type: LedgerActionType) {
  switch (type) {
    case "TRAP_BLOCKED":
      return <Ban className="h-[18px] w-[18px]" />;
    case "TICKET_APPROVED":
      return <CheckCircle2 className="h-[18px] w-[18px]" />;
    case "CONTRARIAN_OVERRIDE":
      return <Gavel className="h-[18px] w-[18px]" />;
    case "KILL_SWITCH_FIRED":
      return <ShieldAlert className="h-[18px] w-[18px]" />;
    default:
      return <XCircle className="h-[18px] w-[18px]" />;
  }
}

function KV({ k, v }: { k: string; v: string }) {
  return (
    <div className="min-w-0">
      <div className="text-[10.5px] font-medium uppercase tracking-[0.08em] text-mute">{k}</div>
      <div className="mt-0.5 break-words text-[12.5px] font-medium text-fg">{v}</div>
    </div>
  );
}

function EntryRow({ entry }: { entry: ProofLedgerEntry }) {
  const s = entry.evidenceSnapshot;
  const passedRules = entry.ruleResults.filter((r) => r.passed).length;
  const style = ACTION_STYLE[entry.actionType];
  return (
    <details className="group">
      <summary className="flex cursor-pointer items-start gap-3 px-4 py-3.5 transition hover:bg-[#fbfaff] sm:px-5">
        <span
          className={cx(
            "flex h-10 w-10 shrink-0 items-center justify-center rounded-full",
            style.tile,
          )}
        >
          {actionIcon(entry.actionType)}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="text-[12.5px] font-semibold text-fg">
              {ACTION_LABEL[entry.actionType]}
            </span>
            <span className="text-[11.5px] text-mute">{fmtUtcDateTime(entry.timestamp)}</span>
          </span>
          <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="font-display text-[14.5px] font-bold tracking-tight text-fg">
              {entry.assetSymbol}
            </span>
            <SideBadge side={entry.direction} />
            {entry.thesisId != null && (
              <span className="text-[11.5px] text-mute">thesis #{entry.thesisId}</span>
            )}
          </span>
          <span className="mt-1.5 block text-[13px] leading-snug text-[#5e5b71]">
            {plainCopy(entry.summary)}
          </span>
        </span>
        <ChevronDown className="mt-1 h-4 w-4 shrink-0 text-[#c9c6d8] transition group-open:rotate-180" />
      </summary>

      <div className="space-y-4 border-t border-line bg-[#fbfaff] px-4 py-4 sm:px-5">
        <div>
          <h5 className="text-[12.5px] font-semibold text-fg">Evidence at decision time</h5>
          <div className="mt-2.5 grid grid-cols-2 gap-x-5 gap-y-3 sm:grid-cols-3">
            <KV k="Win rate · 30D" v={s.winRatePct != null ? `${s.winRatePct.toFixed(1)}%` : "—"} />
            <KV k="Scored 30D sample" v={s.sampleSize != null ? `${s.sampleSize} positions` : "—"} />
            <KV
              k="Backers"
              v={
                s.backerCount != null
                  ? `${s.backerCount}${s.holdingCount != null ? ` · ${s.holdingCount} holding` : ""}`
                  : "—"
              }
            />
            <KV k="Leaders direction" v={s.smartMoneyDirection?.toUpperCase() ?? "—"} />
            <KV k="Crowd direction" v={s.crowdDirection?.toUpperCase() ?? "—"} />
            <KV k="Crowded side" v={s.trapSide?.toUpperCase() ?? "None"} />
            <KV
              k="Entry drift"
              v={s.entryDriftPct != null ? `${signed(s.entryDriftPct)}%` : "No reference"}
            />
            <KV k="Invalidation rule" v={s.wrongIfCount > 0 ? "Present" : "Missing"} />
            {s.sharpeRatio != null && <KV k="Sharpe · 30D" v={s.sharpeRatio.toFixed(2)} />}
          </div>
          {s.wrongIf && (
            <p className="mt-3 rounded-[16px] bg-white px-3.5 py-3 text-[12.5px] leading-relaxed text-[#5e5b71]">
              <span className="font-semibold text-fg">Invalidation rule: </span>
              {s.wrongIf}
            </p>
          )}
        </div>

        {entry.ruleResults.length > 0 && (
          <div>
            <h5 className="text-[12.5px] font-semibold text-fg">
              Rule breakdown{" "}
              <span className="font-normal text-mute">
                {passedRules}/{entry.ruleResults.length} passed
              </span>
            </h5>
            <ul className="mt-2 grid gap-2 lg:grid-cols-2">
              {entry.ruleResults.map((r) => (
                <li
                  key={r.ruleId}
                  className="flex items-start gap-2 rounded-[16px] bg-white px-3 py-2.5"
                >
                  {r.passed ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#0fa875]" />
                  ) : (
                    <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#ef4468]" />
                  )}
                  <span className="min-w-0 text-[12px] leading-snug">
                    <span className="font-medium text-fg">{plainCopy(r.label)}</span>
                    <span className="text-mute"> — {plainCopy(r.actualDisplay)}</span>
                    <span className="mt-0.5 block text-[11.5px] text-mute">{plainCopy(r.reason)}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {entry.triggeredReasons.length > 0 && (
          <div className="rounded-[18px] bg-[#ef4468]/[0.08] px-3.5 py-3">
            <div className="text-[12px] font-semibold text-[#dc2f55]">Exit triggers</div>
            <ul className="mt-1.5 space-y-1 text-[12.5px] leading-snug text-[#8f2a42]">
              {entry.triggeredReasons.map((r, i) => (
                <li key={i} className="break-words">
                  • {plainCopy(r)}
                </li>
              ))}
            </ul>
          </div>
        )}

        {entry.overrideReason && (
          <div className="rounded-[18px] bg-[#dd8b05]/[0.09] px-3.5 py-3 text-[12.5px] leading-relaxed text-[#8a5c04]">
            <span className="font-semibold">Override reason: </span>
            {entry.overrideReason}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-mute">
          <span>Entry {entry.id.slice(0, 8)}…</span>
          {entry.ticketId && <span>Position {entry.ticketId.slice(0, 8)}…</span>}
          {entry.centaurRequestId && (
            <span title={entry.centaurRequestId}>
              Centaur req {entry.centaurRequestId.slice(0, 8)}…
            </span>
          )}
          {entry.sourceUrls.slice(0, 3).map((u, i) => {
            const url = safeUrl(u);
            return url ? (
              <a
                key={i}
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-medium text-[#4f3ef0] hover:underline"
              >
                Source {i + 1} <ExternalLink className="h-3 w-3" />
              </a>
            ) : null;
          })}
        </div>

        {/* Shareable record: public page, PNG and copy-link */}
        <div className="flex flex-wrap items-center gap-2 border-t border-line pt-3.5">
          <span className="mr-1 font-mono text-[9.5px] uppercase tracking-[0.1em] text-mute">
            Share this record
          </span>
          <Link
            href={`/receipt/${entry.id}`}
            target="_blank"
            className="inline-flex items-center gap-1.5 rounded-full bg-[#17142b] px-3.5 py-2 text-[11.5px] font-semibold text-white transition hover:bg-[#2b2745]"
          >
            Record page <ExternalLink className="h-3 w-3" />
          </Link>
          <a
            href={`/api/receipt/${entry.id}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-3.5 py-2 text-[11.5px] font-semibold text-fg transition hover:border-line2"
          >
            <FileImage className="h-3.5 w-3.5 text-[#5b48f5]" /> Download PNG
          </a>
          <CopyReceiptLink id={entry.id} />
        </div>
      </div>
    </details>
  );
}

function CopyReceiptLink({ id }: { id: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={() => {
        const url = `${window.location.origin}/receipt/${id}`;
        navigator.clipboard?.writeText(url).then(
          () => {
            setCopied(true);
            window.setTimeout(() => setCopied(false), 1800);
          },
          () => {},
        );
      }}
      className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-3.5 py-2 text-[11.5px] font-semibold text-fg transition hover:border-line2"
    >
      {copied ? <Check className="h-3.5 w-3.5 text-[#0a8f68]" /> : <Copy className="h-3.5 w-3.5 text-[#5b48f5]" />}
      {copied ? "Copied link" : "Copy link"}
    </button>
  );
}

function GraveyardPanel({ items, error }: { items: GraveyardItem[]; error: string | null }) {
  const reasonCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const item of items) {
      const reason = item.thesis.end?.reason ?? "ended";
      counts[reason] = (counts[reason] ?? 0) + 1;
    }
    return counts;
  }, [items]);

  return (
    <section className="rounded-[28px] bg-white p-5 shadow-soft sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#ef4468]/[0.1] text-[#dc2f55]">
            <Archive className="h-5 w-5" />
          </span>
          <div>
            <h2 className="font-display text-[20px] font-semibold tracking-tight text-fg">
              Ended theses
            </h2>
            <p className="mt-1 max-w-xl text-[12.5px] leading-relaxed text-[#5e5b71]">
              Real theses Centaur ended recently — mostly invalidated or played out, with citations.
              A clear record of when a thesis stops being true.
            </p>
          </div>
        </div>
        {items.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {Object.entries(reasonCounts).map(([reason, count]) => (
              <span
                key={reason}
                className={cx(
                  "rounded-full px-2.5 py-1 text-[11px] font-semibold leading-none",
                  END_TONE[reason] ?? END_TONE.expired,
                )}
              >
                {count} {reason.replace("_", " ")}
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="mt-4">
        {error && (
          <div className="flex items-start gap-2 rounded-[18px] bg-[#dd8b05]/[0.1] px-3.5 py-3 text-[12px] text-[#9a6603]">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>Could not load ended theses: {error}</span>
          </div>
        )}
        {!error && items.length === 0 && (
          <p className="py-3 text-[13px] text-mute">
            Centaur returned no ended theses for this key right now.
          </p>
        )}
        {items.length > 0 && (
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {items.map(({ thesis, asset }) => {
              const reason = thesis.end?.reason ?? "ended";
              const citations = thesis.end?.check?.citations ?? [];
              return (
                <article
                  key={thesis.id}
                  className="flex flex-col rounded-[22px] bg-[#f7f6fb] p-4"
                >
                  <div className="flex items-center gap-2">
                    <SideBadge side={thesis.side} />
                    <span className="font-display text-[13px] font-bold tracking-tight text-fg">
                      {asset.symbol}
                    </span>
                    <span className="max-w-[100px] truncate text-[11.5px] text-mute">
                      {asset.name}
                    </span>
                    <span
                      className={cx(
                        "ml-auto rounded-full px-2 py-0.5 text-[10px] font-semibold capitalize leading-none",
                        END_TONE[reason] ?? END_TONE.expired,
                      )}
                    >
                      {reason.replace("_", " ")}
                    </span>
                  </div>
                  <h3 className="mt-2.5 line-clamp-3 text-[13.5px] font-medium leading-snug text-fg">
                    {thesis.title}
                  </h3>
                  <p className="mt-2 text-[11.5px] text-mute">
                    Ended {fmtUtcDate(thesis.end?.at)} · {thesis.backerCount} backers
                  </p>
                  {citations.length > 0 && (
                    <div className="mt-2.5 space-y-1.5">
                      {citations.slice(0, 2).map((c, i) => {
                        const url = safeUrl(c.url);
                        return url ? (
                          <a
                            key={i}
                            href={url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-start gap-1.5 text-[12px] font-medium leading-snug text-[#4f3ef0] hover:underline"
                          >
                            <span className="line-clamp-2">{truncate(c.title, 60)}</span>
                            <ExternalLink className="mt-0.5 h-3 w-3 shrink-0" />
                          </a>
                        ) : null;
                      })}
                      {citations.length > 2 && (
                        <span className="text-[11px] text-mute">
                          +{citations.length - 2} more sources
                        </span>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}

function WebhookPanel({ webhook }: { webhook: LedgerPageData["webhook"] }) {
  return (
    <section className="rounded-[28px] bg-white p-5 shadow-soft sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#5b48f5]/[0.09] text-[#4f3ef0]">
            <Radio className="h-5 w-5" />
          </span>
          <h2 className="font-display text-[20px] font-semibold tracking-tight text-fg">
            Webhook channel
          </h2>
        </div>
        <span
          className={cx(
            "rounded-full px-2.5 py-1 text-[11px] font-semibold leading-none",
            webhook.available
              ? "bg-[#0fa875]/[0.11] text-[#0a9468]"
              : "bg-[#dd8b05]/[0.13] text-[#bd7704]",
          )}
        >
          {webhook.available ? "Active" : "Partner scope required"}
        </span>
      </div>
      <p className="mt-2.5 text-[13px] leading-relaxed text-[#5e5b71]">{webhook.message}</p>

      <div className="mt-4 grid gap-2.5 sm:grid-cols-3">
        <div className="rounded-[18px] bg-[#f7f6fb] p-3.5">
          <div className="text-[10.5px] font-medium uppercase tracking-[0.08em] text-mute">
            Receiver endpoint
          </div>
          <div className="mt-1 break-all font-mono text-[11px] text-fg">/api/webhooks/centaur</div>
        </div>
        <div className="rounded-[18px] bg-[#f7f6fb] p-3.5">
          <div className="text-[10.5px] font-medium uppercase tracking-[0.08em] text-mute">
            Signing secret
          </div>
          <div className="mt-1 text-[12.5px] font-medium text-fg">
            {webhook.receiverConfigured ? "Configured" : "Not set"}
          </div>
        </div>
        <div className="rounded-[18px] bg-[#f7f6fb] p-3.5">
          <div className="text-[10.5px] font-medium uppercase tracking-[0.08em] text-mute">
            Position sync
          </div>
          <div className="mt-1 text-[12.5px] font-medium text-fg">REST polling (primary)</div>
        </div>
      </div>

      {webhook.endpoints.length > 0 && (
        <div className="mt-4">
          <h3 className="text-[12.5px] font-semibold text-fg">Registered endpoints</h3>
          <ul className="mt-2 space-y-2">
            {webhook.endpoints.map((ep) => (
              <li key={ep.id} className="rounded-[18px] bg-[#f7f6fb] px-3.5 py-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={cx(
                      "rounded-full px-2 py-0.5 text-[10px] font-semibold leading-none",
                      ep.status === "active" || ep.status === "ACTIVE"
                        ? "bg-[#0fa875]/[0.11] text-[#0a9468]"
                        : "bg-[#dd8b05]/[0.13] text-[#bd7704]",
                    )}
                  >
                    {ep.status}
                  </span>
                  <span className="break-all font-mono text-[11px] text-fg">{ep.url}</span>
                  <span className="ml-auto text-[11px] text-mute">
                    schema v{ep.payloadSchemaVersion ?? "?"}
                  </span>
                </div>
                <p className="mt-1.5 text-[11.5px] leading-relaxed text-mute">
                  Listens for{" "}
                  <span className="font-medium text-[#5e5b71]">
                    {ep.eventTypes.join(", ") || "—"}
                  </span>
                  {ep.description ? ` · ${plainCopy(ep.description)}` : ""}
                </p>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-4">
        <h3 className="text-[12.5px] font-semibold text-fg">Verified deliveries</h3>
        {webhook.events.length === 0 ? (
          <p className="mt-1.5 text-[12px] leading-relaxed text-mute">
            None yet. This list fills as signed Centaur deliveries reach the receiver.
          </p>
        ) : (
          <ul className="mt-2 space-y-2">
            {webhook.events.map((ev: WebhookEventLog) => (
              <li
                key={ev.id}
                className="flex items-center gap-3 rounded-[16px] bg-[#f7f6fb] px-3.5 py-1.5"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#0fa875]/[0.11] text-[#0a9468]">
                  <Check className="h-4 w-4" />
                </span>
                <span className="min-w-0 flex-1 py-1.5">
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span className="break-all font-mono text-[11.5px] font-medium text-fg">
                      {ev.type}
                    </span>
                    {ev.test && (
                      <span className="rounded-full bg-[#5b48f5]/[0.09] px-2 py-0.5 text-[9.5px] font-semibold leading-none text-[#4f3ef0]">
                        Test
                      </span>
                    )}
                  </span>
                  <span className="mt-0.5 block text-[11.5px] text-mute">
                    {fmtUtcDateTime(ev.receivedAt)}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <p className="mt-4 text-[12px] leading-relaxed text-mute">
        Sync live re-reads Centaur over REST, so position checks work without webhooks. When the
        key has <span className="font-medium text-[#5e5b71]">webhooks.manage</span>, CRUX registers{" "}
        <span className="break-all font-mono text-[11px] text-[#5e5b71]">
          https://&lt;domain&gt;/api/webhooks/centaur
        </span>{" "}
        for <span className="font-medium text-[#5e5b71]">thesis.ended</span> and positioning updates.
        Every delivery is verified on the raw body with Centaur-Signature before a{" "}
        <span className="font-medium text-[#5e5b71]">thesis.ended</span> automatically updates
        matching positions.
      </p>
    </section>
  );
}

export function LedgerClient({ data, embedded = false }: { data: LedgerPageData; embedded?: boolean }) {
  const { entries, stats, graveyard, graveyardError, webhook } = data;
  const [filter, setFilter] = useState<Filter>("ALL");

  const actionCounts = useMemo(() => {
    const counts: Record<string, number> = { ALL: entries.length };
    for (const e of entries) counts[e.actionType] = (counts[e.actionType] ?? 0) + 1;
    return counts;
  }, [entries]);

  const filtered = useMemo(
    () => (filter === "ALL" ? entries : entries.filter((e) => e.actionType === filter)),
    [entries, filter],
  );

  const tiles = [
    {
      label: "Trades blocked",
      value: stats.trapsBlocked,
      hint: "Refusals and blocked entries",
      tone: stats.trapsBlocked > 0 ? "text-[#dc2f55]" : "text-mute",
    },
    {
      label: "Positions opened",
      value: stats.ticketsArmed,
      hint: "Paper positions tracked",
      tone: stats.ticketsArmed > 0 ? "text-[#0a9468]" : "text-mute",
    },
    {
      label: "Overrides",
      value: stats.overrides,
      hint: "Logged with a written reason",
      tone: stats.overrides > 0 ? "text-[#bd7704]" : "text-mute",
    },
    {
      label: "Exits triggered",
      value: stats.killSwitchesFired,
      hint: "Real invalidation alerts",
      tone: stats.killSwitchesFired > 0 ? "text-[#dc2f55]" : "text-mute",
    },
    {
      label: "Positions closed",
      value: stats.ticketsClosed,
      hint: "Archived by you",
      tone: "text-[#5e5b71]",
    },
  ];

  return (
    <div className={embedded ? "space-y-4" : "mx-auto max-w-[1180px] space-y-4 px-4 pb-10 pt-4 sm:px-6 lg:px-8 lg:pt-8"}>
      {/* Header */}
      {!embedded && (
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-[28px] font-bold tracking-tight text-fg sm:text-[32px]">
            Decision log
          </h1>
          <p className="mt-1 max-w-lg text-[13px] leading-relaxed text-mute">
            Every decision with its record — numbers, rules, sources and Centaur request IDs.
          </p>
        </div>
        <Link
          href="/terminal"
          aria-label="Open Terminal"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#5b48f5] text-white shadow-hero transition active:scale-95"
        >
          <Radar className="h-5 w-5" />
        </Link>
      </div>
      )}

      {/* Summary tiles */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {tiles.map((tile, i) => (
          <div
            key={tile.label}
            className={cx(
              "rounded-[24px] bg-white px-4 py-4 shadow-soft",
              i === tiles.length - 1 && "col-span-2 sm:col-span-1",
            )}
          >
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

      {/* Decisions */}
      <section className="overflow-hidden rounded-[28px] bg-white shadow-soft">
        <div className="px-4 pb-3 pt-5 sm:px-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-display text-[20px] font-semibold tracking-tight text-fg">
              Decisions &amp; records
            </h2>
            <span className="text-[12px] text-mute">Tap a row to expand</span>
          </div>
          <div className="no-scrollbar -mx-1 mt-3 flex gap-2 overflow-x-auto px-1 pb-0.5">
            {ACTION_FILTERS.map((f) => (
              <button
                key={f.key}
                type="button"
                onClick={() => setFilter(f.key)}
                aria-pressed={filter === f.key}
                className={filterPill(filter === f.key)}
              >
                {f.label}
                <span className="font-mono text-[10.5px] opacity-60">{actionCounts[f.key] ?? 0}</span>
              </button>
            ))}
          </div>
        </div>

        {entries.length === 0 ? (
          <div className="border-t border-line px-6 py-12 text-center">
            <p className="font-display text-[17px] font-semibold text-fg">No decisions logged yet</p>
            <p className="mx-auto mt-1.5 max-w-sm text-[13px] leading-relaxed text-[#5e5b71]">
              Open the Terminal and run a thesis through the rules gate — either log a refusal or
              open a paper position. Every action creates a record here.
            </p>
            <Link
              href="/terminal"
              className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#5b48f5] px-4 py-2.5 text-[13px] font-semibold text-white shadow-hero"
            >
              <Radar className="h-4 w-4" /> Gate your first setup
            </Link>
          </div>
        ) : filtered.length === 0 ? (
          <div className="border-t border-line px-6 py-10 text-center text-[13px] text-mute">
            No entries of this type yet.{" "}
            <button
              type="button"
              onClick={() => setFilter("ALL")}
              className="font-semibold text-[#4f3ef0] hover:underline"
            >
              Show all
            </button>
          </div>
        ) : (
          <div className="divide-y divide-line border-t border-line">
            {filtered.map((entry) => (
              <EntryRow key={entry.id} entry={entry} />
            ))}
          </div>
        )}
      </section>

      <GraveyardPanel items={graveyard} error={graveyardError} />
      <WebhookPanel webhook={webhook} />
    </div>
  );
}
