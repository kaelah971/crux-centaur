"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  Radio,
  Radar,
  Skull,
  XCircle,
} from "lucide-react";
import type {
  GraveyardItem,
  LedgerActionType,
  LedgerPageData,
  ProofLedgerEntry,
  WebhookEventLog,
} from "@/lib/types";
import { fmtUtcDate, fmtUtcDateTime, safeUrl, signed, truncate } from "@/lib/format";
import {
  ActionBadge,
  ExternalA,
  MonoLabel,
  SidePill,
  cx,
} from "./ui";

type Filter = "ALL" | LedgerActionType;

const ACTION_FILTERS: { key: Filter; label: string }[] = [
  { key: "ALL", label: "All" },
  { key: "TRAP_BLOCKED", label: "Blocked" },
  { key: "TICKET_APPROVED", label: "Approved" },
  { key: "CONTRARIAN_OVERRIDE", label: "Override" },
  { key: "KILL_SWITCH_FIRED", label: "Fired" },
  { key: "TICKET_CLOSED", label: "Closed" },
];

const END_REASON_TONE: Record<string, string> = {
  invalidated: "border-trap/35 bg-trap/10 text-[#ff93a2]",
  played_out: "border-warn/35 bg-warn/10 text-warn",
  target_hit: "border-alpha/35 bg-alpha/10 text-alpha",
  expired: "border-line2 bg-white/[0.04] text-dim",
};

function SnapshotKV({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5 border-b border-line/50 pb-1">
      <span className="text-[9.5px] uppercase tracking-[0.12em] text-mute">{k}</span>
      <span className="text-[11px] text-fg">{v}</span>
    </div>
  );
}

function EntryRow({ entry }: { entry: ProofLedgerEntry }) {
  const s = entry.evidenceSnapshot;
  const passedRules = entry.ruleResults.filter((r) => r.passed).length;
  return (
    <details className="group border-b border-line/70 last:border-b-0">
      <summary className="flex cursor-pointer flex-wrap items-start gap-x-3 gap-y-2 px-3 py-3 transition hover:bg-white/[0.02] sm:px-4">
        <span className="w-[130px] shrink-0 pt-0.5 font-mono text-[10.5px] leading-relaxed text-mute">
          {fmtUtcDateTime(entry.timestamp)}
        </span>
        <ActionBadge actionType={entry.actionType} />
        <span className="inline-flex items-center gap-2 pt-0.5 font-mono text-[11.5px] font-semibold text-fg">
          {entry.assetSymbol}
          <SidePill side={entry.direction} className="px-1 py-0 text-[9px]" />
        </span>
        <span className="min-w-[200px] flex-1 text-[12px] leading-relaxed text-dim">
          {entry.summary}
        </span>
        <ChevronDown className="mt-0.5 h-4 w-4 shrink-0 text-mute transition group-open:rotate-180" />
      </summary>
      <div className="space-y-3.5 border-t border-line/60 bg-ink/35 px-3 py-4 sm:px-4">
        <div>
          <MonoLabel>Evidence snapshot at decision time</MonoLabel>
          <div className="mt-2 grid grid-cols-1 gap-x-5 gap-y-1.5 font-mono sm:grid-cols-2 lg:grid-cols-3">
            <SnapshotKV
              k="Win rate · 30D"
              v={s.winRatePct != null ? `${s.winRatePct.toFixed(1)}%` : "—"}
            />
            <SnapshotKV
              k="Scored 30D sample"
              v={s.sampleSize != null ? `${s.sampleSize} positions` : "—"}
            />
            <SnapshotKV
              k="Backers"
              v={
                s.backerCount != null
                  ? `${s.backerCount}${s.holdingCount != null ? ` · ${s.holdingCount} holding` : ""}`
                  : "—"
              }
            />
            <SnapshotKV k="Leaders direction" v={s.smartMoneyDirection?.toUpperCase() ?? "—"} />
            <SnapshotKV k="Crowd direction" v={s.crowdDirection?.toUpperCase() ?? "—"} />
            <SnapshotKV k="Trap side" v={s.trapSide?.toUpperCase() ?? "none"} />
            <SnapshotKV
              k="Entry drift"
              v={s.entryDriftPct != null ? `${signed(s.entryDriftPct)}%` : "no price reference"}
            />
            <SnapshotKV k="Wrong-if" v={s.wrongIfCount > 0 ? "present" : "missing"} />
            {s.sharpeRatio != null && (
              <SnapshotKV k="Sharpe · 30D" v={s.sharpeRatio.toFixed(2)} />
            )}
          </div>
          {s.wrongIf && (
            <p className="mt-2 rounded-md border border-line bg-panel2/50 px-2.5 py-2 text-[11.5px] leading-relaxed text-dim">
              <span className="font-mono text-[9.5px] uppercase tracking-wider text-mute">
                Wrong-if at decision:{" "}
              </span>
              {s.wrongIf}
            </p>
          )}
        </div>

        {entry.ruleResults.length > 0 && (
          <div>
            <MonoLabel>
              Rule breakdown · {passedRules}/{entry.ruleResults.length} passed
            </MonoLabel>
            <ul className="mt-2 grid gap-1.5 lg:grid-cols-2">
              {entry.ruleResults.map((r) => (
                <li key={r.ruleId} className="flex items-start gap-1.5 text-[11px] leading-snug">
                  {r.passed ? (
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-alpha" />
                  ) : (
                    <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-trap" />
                  )}
                  <span className={r.passed ? "text-dim" : "text-[#ffb3bd]"}>
                    <span className="font-medium text-fg">{r.label}</span> —{" "}
                    <span className="font-mono text-[10px]">{r.actualDisplay}</span>
                    <span className="block text-[10.5px] text-mute">{r.reason}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {entry.triggeredReasons.length > 0 && (
          <div className="rounded-lg border border-trap/35 bg-trap/[0.06] px-2.5 py-2">
            <MonoLabel className="text-[#ff93a2]">Kill-switch triggers</MonoLabel>
            <ul className="mt-1 space-y-0.5 text-[11.5px] leading-snug text-[#ffd0d6]">
              {entry.triggeredReasons.map((r, i) => (
                <li key={i} className="break-words">
                  ▸ {r}
                </li>
              ))}
            </ul>
          </div>
        )}

        {entry.overrideReason && (
          <div className="rounded-lg border border-warn/25 bg-warn/[0.05] px-2.5 py-2 text-[11.5px] leading-relaxed text-[#f3d9a4]">
            <span className="font-mono text-[9.5px] uppercase tracking-wider text-warn/85">
              Override reason:{" "}
            </span>
            {entry.overrideReason}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[10px] text-mute">
          <span>entry {entry.id.slice(0, 8)}…</span>
          {entry.thesisId != null && <span>thesis #{entry.thesisId}</span>}
          {entry.ticketId && <span>ticket {entry.ticketId.slice(0, 8)}…</span>}
          {entry.centaurRequestId ? (
            <span title={entry.centaurRequestId}>
              centaur req {entry.centaurRequestId.slice(0, 8)}…
            </span>
          ) : (
            <span>no upstream request id</span>
          )}
          {entry.sourceUrls.slice(0, 3).map((u, i) => {
            const url = safeUrl(u);
            return url ? (
              <ExternalA key={i} href={url} className="font-sans text-[10.5px]">
                source {i + 1} ↗
              </ExternalA>
            ) : null;
          })}
        </div>
      </div>
    </details>
  );
}

function GraveyardPanel({
  items,
  error,
}: {
  items: GraveyardItem[];
  error: string | null;
}) {
  const reasonCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const item of items) {
      const reason = item.thesis.end?.reason ?? "ended";
      counts[reason] = (counts[reason] ?? 0) + 1;
    }
    return counts;
  }, [items]);

  return (
    <section className="rounded-[28px] border border-line bg-panel/75 shadow-[0_16px_50px_-28px_rgba(0,0,0,0.8)] backdrop-blur-sm">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line/80 px-4 py-4 sm:px-5">
        <div>
          <div className="flex items-center gap-2">
            <Skull className="h-4 w-4 text-[#ff93a2]" />
            <h2 className="font-display text-[17px] font-semibold tracking-tight text-fg">
              Thesis Graveyard
            </h2>
            <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-mute">
              · state=ended
            </span>
          </div>
          <p className="mt-1 text-[12px] leading-relaxed text-dim">
            Real theses Centaur ended recently — mostly invalidated or played out, with citations.
            These are the invalidation events a CRUX kill-switch exists to catch.
          </p>
        </div>
        {items.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {Object.entries(reasonCounts).map(([reason, count]) => (
              <span
                key={reason}
                className={cx(
                  "rounded-md border px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider",
                  END_REASON_TONE[reason] ?? END_REASON_TONE.expired,
                )}
              >
                {count} {reason.replace("_", " ")}
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="p-3 sm:p-4">
        {error && (
          <div className="flex items-start gap-2 rounded-lg border border-warn/30 bg-warn/[0.06] px-2.5 py-2 text-[11.5px] text-warn">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>Could not load ended theses: {error}</span>
          </div>
        )}
        {!error && items.length === 0 && (
          <p className="px-1 py-3 text-[12.5px] text-mute">
            Centaur returned no ended theses in the last 30 days for this key.
          </p>
        )}
        {items.length > 0 && (
          <div className="grid gap-2.5 md:grid-cols-2 xl:grid-cols-3">
            {items.map(({ thesis, asset }) => {
              const reason = thesis.end?.reason ?? "ended";
              const citations = thesis.end?.check?.citations ?? [];
              return (
                <article
                  key={thesis.id}
                  className="flex flex-col rounded-xl border border-line bg-panel2/45 p-3"
                >
                  <div className="flex items-center gap-2">
                    <SidePill side={thesis.side} />
                    <span className="font-mono text-[12px] font-semibold tracking-wide text-fg">
                      {asset.symbol}
                    </span>
                    <span className="max-w-[110px] truncate text-[11px] text-mute">
                      {asset.name}
                    </span>
                    <span
                      className={cx(
                        "ml-auto rounded-md border px-1.5 py-0.5 font-mono text-[9.5px] font-semibold uppercase tracking-wider",
                        END_REASON_TONE[reason] ?? END_REASON_TONE.expired,
                      )}
                    >
                      {reason.replace("_", " ")}
                    </span>
                  </div>
                  <h3 className="mt-2 line-clamp-3 text-[13px] font-medium leading-snug text-fg/95">
                    {thesis.title}
                  </h3>
                  <div className="mt-1.5 font-mono text-[10px] text-mute">
                    ended {fmtUtcDate(thesis.end?.at)} · {thesis.backerCount} backers · thesis #
                    {thesis.id}
                  </div>
                  {citations.length > 0 && (
                    <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1">
                      {citations.slice(0, 2).map((c, i) => {
                        const url = safeUrl(c.url);
                        return url ? (
                          <ExternalA key={i} href={url} className="text-[11px]">
                            {truncate(c.title, 46)} ↗
                          </ExternalA>
                        ) : null;
                      })}
                      {citations.length > 2 && (
                        <span className="font-mono text-[10px] text-mute">
                          +{citations.length - 2} sources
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
    <section className="rounded-[28px] border border-line bg-panel/75 p-4 shadow-[0_16px_50px_-28px_rgba(0,0,0,0.8)] backdrop-blur-sm sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Radio className="h-4 w-4 text-info" />
          <h2 className="font-display text-[17px] font-semibold tracking-tight text-fg">
            Centaur webhook channel
          </h2>
        </div>
        <span
          className={cx(
            "rounded-md border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.1em]",
            webhook.available
              ? "border-alpha/35 bg-alpha/10 text-alpha"
              : "border-warn/35 bg-warn/10 text-warn",
          )}
        >
          {webhook.available ? "Management enabled" : "Locked · partner scope required"}
        </span>
      </div>
      <p className="mt-2 text-[12.5px] leading-relaxed text-dim">{webhook.message}</p>
      <div className="mt-3 grid gap-2 sm:grid-cols-3">
        <div className="rounded-lg border border-line bg-panel2/50 px-2.5 py-2">
          <div className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-mute">
            Receiver endpoint
          </div>
          <div className="mt-0.5 break-all font-mono text-[10.5px] text-fg">
            /api/webhooks/centaur
          </div>
        </div>
        <div className="rounded-lg border border-line bg-panel2/50 px-2.5 py-2">
          <div className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-mute">
            Signing secret
          </div>
          <div className="mt-0.5 font-mono text-[10.5px] text-fg">
            {webhook.receiverConfigured ? "configured" : "not set"}
          </div>
        </div>
        <div className="rounded-lg border border-line bg-panel2/50 px-2.5 py-2">
          <div className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-mute">
            Kill-switch sync
          </div>
          <div className="mt-0.5 font-mono text-[10.5px] text-fg">REST polling (primary)</div>
        </div>
      </div>
      <p className="mt-2.5 text-[11px] leading-relaxed text-mute">
        Sync live re-reads Centaur over REST, so kill-switch checks work without webhooks. When an
        active partner key with <span className="font-mono text-dim">webhooks.manage</span> is
        configured: register{" "}
        <span className="break-all font-mono text-dim">https://&lt;your-domain&gt;/api/webhooks/centaur</span>{" "}
        for <span className="font-mono text-dim">thesis.ended</span> and{" "}
        <span className="font-mono text-dim">positioning.*.updated</span>, set{" "}
        <span className="font-mono text-dim">CENTAUR_WEBHOOK_SECRET</span>, and CRUX verifies each
        delivery on the raw body (Centaur-Signature: HMAC-SHA256, 300s tolerance) before a{" "}
        <span className="font-mono text-dim">thesis.ended</span> auto-fires matching tickets.
      </p>

      {webhook.endpoints.length > 0 && (
        <div className="mt-3">
          <MonoLabel>Registered endpoints</MonoLabel>
          <ul className="mt-2 space-y-2">
            {webhook.endpoints.map((ep) => (
              <li
                key={ep.id}
                className="rounded-lg border border-line bg-panel2/50 px-2.5 py-2 font-mono text-[10.5px]"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={cx(
                      "rounded px-1.5 py-0.5 text-[9.5px] font-bold uppercase tracking-wider",
                      ep.status === "active"
                        ? "bg-alpha/10 text-alpha"
                        : "bg-warn/10 text-warn",
                    )}
                  >
                    {ep.status}
                  </span>
                  <span className="break-all text-fg">{ep.url}</span>
                  <span className="ml-auto text-mute">
                    schema v{ep.payloadSchemaVersion ?? "?"}
                  </span>
                </div>
                <div className="mt-1 text-mute">
                  events: <span className="text-dim">{ep.eventTypes.join(", ") || "—"}</span>
                  {ep.description ? (
                    <>
                      {" "}
                      · <span className="text-dim">{ep.description}</span>
                    </>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-3">
        <MonoLabel>Deliveries verified by this deployment</MonoLabel>
        {webhook.events.length === 0 ? (
          <p className="mt-1.5 text-[11.5px] text-mute">
            None yet. This list fills as signed Centaur deliveries reach the receiver.
          </p>
        ) : (
          <ul className="mt-2 divide-y divide-line/60 overflow-hidden rounded-lg border border-line bg-ink/40">
            {webhook.events.map((ev: WebhookEventLog) => (
              <li
                key={ev.id}
                className="flex flex-wrap items-center gap-x-3 gap-y-1 px-2.5 py-2 font-mono text-[10.5px]"
              >
                <span className="text-fg">{ev.type}</span>
                <span className="text-dim">{ev.summary}</span>
                {ev.test && (
                  <span className="rounded border border-info/30 bg-info/10 px-1 text-[9px] text-info">
                    TEST
                  </span>
                )}
                <span className="ml-auto text-mute">{fmtUtcDateTime(ev.receivedAt)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

export function LedgerClient({ data }: { data: LedgerPageData }) {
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
      label: "Traps blocked",
      value: stats.trapsBlocked,
      hint: "refusals + blocked arm attempts",
      tone: stats.trapsBlocked > 0 ? "text-[#ff93a2]" : "text-mute",
    },
    {
      label: "Tickets armed",
      value: stats.ticketsArmed,
      hint: "paper kill-switch watches",
      tone: stats.ticketsArmed > 0 ? "text-alpha" : "text-mute",
    },
    {
      label: "Overrides",
      value: stats.overrides,
      hint: "documented contrarian arms",
      tone: stats.overrides > 0 ? "text-warn" : "text-mute",
    },
    {
      label: "Kill-switches fired",
      value: stats.killSwitchesFired,
      hint: "real invalidation alerts",
      tone: stats.killSwitchesFired > 0 ? "text-trap" : "text-mute",
    },
    {
      label: "Tickets closed",
      value: stats.ticketsClosed,
      hint: "archived by the user",
      tone: "text-dim",
    },
  ];

  return (
    <main className="mx-auto max-w-[1500px] space-y-5 px-4 py-6 lg:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <MonoLabel>Proof ledger</MonoLabel>
          <h1 className="mt-1.5 font-display text-2xl font-semibold tracking-tight text-fg sm:text-[28px]">
            Every decision, with its receipts
          </h1>
          <p className="mt-1.5 max-w-2xl text-[13px] leading-relaxed text-dim">
            Blocked traps, approved tickets, documented overrides and fired kill-switches — each
            entry stores the exact numbers, rule breakdown, sources and Centaur request IDs at
            decision time.
          </p>
        </div>
        <Link
          href="/app"
          className="inline-flex items-center gap-1.5 rounded-lg border border-line2 bg-white/[0.04] px-3 py-2 text-[12.5px] font-medium text-fg transition hover:bg-white/[0.08]"
        >
          <Radar className="h-3.5 w-3.5 text-brand" /> Open Radar &amp; Gate
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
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

      <section className="rounded-[28px] border border-line bg-panel/75 shadow-[0_16px_50px_-28px_rgba(0,0,0,0.8)] backdrop-blur-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line/80 px-4 py-3.5 sm:px-5">
          <div>
            <h2 className="font-display text-[17px] font-semibold tracking-tight text-fg">
              Decisions &amp; receipts
            </h2>
            <p className="mt-0.5 text-[11.5px] text-mute">
              Newest first · click any row to expand the evidence snapshot and rule breakdown
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {ACTION_FILTERS.map((f) => (
              <button
                key={f.key}
                type="button"
                onClick={() => setFilter(f.key)}
                aria-pressed={filter === f.key}
                className={cx(
                  "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11.5px] font-medium transition",
                  filter === f.key
                    ? "border-brand/50 bg-brand/[0.09] text-fg"
                    : "border-line bg-panel2/40 text-dim hover:border-line2 hover:text-fg",
                )}
              >
                {f.label}
                <span className="font-mono text-[10px] text-mute">{actionCounts[f.key] ?? 0}</span>
              </button>
            ))}
          </div>
        </div>

        {entries.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="font-display text-[15px] font-semibold text-fg">
              No decisions logged yet
            </p>
            <p className="mx-auto mt-1.5 max-w-md text-[12.5px] leading-relaxed text-dim">
              Open the Radar, run a thesis through the gate, and either log a refusal or arm a
              kill-switch. Every action creates a verifiable receipt here.
            </p>
            <Link
              href="/app"
              className="mt-4 inline-flex items-center gap-2 rounded-lg bg-brand px-3.5 py-2 text-[12.5px] font-semibold text-[#0a0d12] transition hover:bg-[#e2ff90]"
            >
              <Radar className="h-4 w-4" /> Gate your first setup
            </Link>
          </div>
        ) : filtered.length === 0 ? (
          <div className="px-6 py-10 text-center text-[12.5px] text-mute">
            No entries of this type yet.{" "}
            <button
              type="button"
              onClick={() => setFilter("ALL")}
              className="font-medium text-brand hover:underline"
            >
              Show all
            </button>
          </div>
        ) : (
          <div>
            {filtered.map((entry) => (
              <EntryRow key={entry.id} entry={entry} />
            ))}
          </div>
        )}
      </section>

      <GraveyardPanel items={graveyard} error={graveyardError} />
      <WebhookPanel webhook={webhook} />
    </main>
  );
}
