"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Ban,
  CheckCircle2,
  ExternalLink,
  FileCheck2,
  Gavel,
  Info,
  ListChecks,
  Loader2,
  ShieldAlert,
  ShieldCheck,
  Swords,
  Target,
  Users,
  XCircle,
} from "lucide-react";
import type {
  GuardrailPolicy,
  InspectBundle,
  RuleEvaluation,
  SmartMoneyCohort,
} from "@/lib/types";
import {
  evaluatePolicyGate,
  GUARDRAIL_PRESETS,
  policyForPreset,
  type PolicyPresetId,
} from "@/lib/policy-engine";
import {
  fmtMoney,
  fmtPct,
  fmtUtcDateTime,
  safeUrl,
  signed,
  truncate,
} from "@/lib/format";
import { GuardrailControls } from "./GuardrailControls";
import {
  ExternalA,
  MonoLabel,
  RegimeBadge,
  SidePill,
  cx,
} from "./ui";

interface GatekeeperInspectorProps {
  bundle: InspectBundle;
  onSelectThesis: (thesisId: number) => void;
  onActionComplete?: () => void;
  defaultPreset?: PolicyPresetId;
}

type Feedback = {
  tone: "ok" | "err" | "info";
  text: string;
  href?: string;
  hrefLabel?: string;
};

function SectionTitle({
  icon,
  children,
  right,
}: {
  icon?: React.ReactNode;
  children: React.ReactNode;
  right?: React.ReactNode;
}) {
  return (
    <div className="mb-2 flex items-center justify-between gap-2">
      <div className="flex items-center gap-1.5">
        {icon}
        <MonoLabel>{children}</MonoLabel>
      </div>
      {right}
    </div>
  );
}

function CohortTile({
  title,
  cohort,
}: {
  title: string;
  cohort: SmartMoneyCohort;
}) {
  const total = Math.max(cohort.longs + cohort.shorts, 1);
  const longShare = (cohort.longs / total) * 100;
  return (
    <div className="rounded-lg border border-line bg-ink/50 p-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-mute">{title}</span>
        <SidePill side={cohort.direction} />
      </div>
      <div className="mt-2.5 flex h-1.5 overflow-hidden rounded-full bg-white/5">
        <div className="h-full bg-alpha/85" style={{ width: `${longShare}%` }} />
        <div className="h-full bg-trap/85" style={{ width: `${100 - longShare}%` }} />
      </div>
      <div className="mt-2 flex items-baseline justify-between gap-2 font-mono text-[11px]">
        <span className="text-dim">
          <b className="text-fg">{cohort.longs}</b> long · <b className="text-fg">{cohort.shorts}</b>{" "}
          short
        </span>
        <span className="text-mute">{cohort.eligibleCount} eligible</span>
      </div>
      <div className="mt-1 flex items-baseline justify-between gap-2 font-mono text-[10.5px] text-mute">
        <span>net {signed(cohort.netPercent)}%</span>
        <span>
          open return{" "}
          <span className={cohort.openReturnPercent != null && cohort.openReturnPercent >= 0 ? "text-alpha" : "text-[#ff8296]"}>
            {fmtPct(cohort.openReturnPercent)}
          </span>
        </span>
      </div>
    </div>
  );
}

function RuleRow({ rule }: { rule: RuleEvaluation }) {
  return (
    <li className="flex gap-2.5 py-2.5">
      {rule.passed ? (
        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-alpha" />
      ) : (
        <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-trap" />
      )}
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-[12.5px] font-medium text-fg">{rule.label}</span>
          <span
            className={cx(
              "shrink-0 font-mono text-[9.5px] font-bold uppercase tracking-[0.12em]",
              rule.passed ? "text-alpha/80" : "text-trap",
            )}
          >
            {rule.passed ? "PASS" : "BLOCK"}
          </span>
        </div>
        <div className="mt-1 grid gap-0.5 text-[11.5px] leading-snug">
          <span className="break-words text-dim">
            <span className="text-mute">Actual: </span>
            <span className="font-mono text-[10.5px] text-fg/90">{rule.actualDisplay}</span>
          </span>
          <span className="break-words text-mute">
            <span className="text-mute">Threshold: </span>
            <span className="font-mono text-[10px]">{rule.thresholdDisplay}</span>
          </span>
          <span className={rule.passed ? "text-mute" : "text-[#ffb3bd]"}>{rule.reason}</span>
        </div>
      </div>
    </li>
  );
}

function SignalBox({
  title,
  badge,
  children,
}: {
  title: string;
  badge?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-line bg-panel2/60 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <MonoLabel>{title}</MonoLabel>
        {badge}
      </div>
      <div className="mt-1.5 text-[12px] leading-relaxed text-dim">{children}</div>
    </div>
  );
}

export function GatekeeperInspector({
  bundle,
  onSelectThesis,
  onActionComplete,
}: GatekeeperInspectorProps) {
  const { asset, regime, signals, theses, selectedThesis, backers, holdingCount, evidence, requestIds } =
    bundle;

  const [presetId, setPresetId] = useState<PolicyPresetId | "custom">("discipline");
  const [policy, setPolicy] = useState<GuardrailPolicy>(() => policyForPreset("discipline"));
  const [busy, setBusy] = useState<"refuse" | "arm" | "override" | null>(null);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [overrideOpen, setOverrideOpen] = useState(false);
  const [overrideReason, setOverrideReason] = useState("");
  const [armedTicketId, setArmedTicketId] = useState<string | null>(null);
  const [refusalLogged, setRefusalLogged] = useState(false);

  const gate = useMemo(
    () => (evidence ? evaluatePolicyGate({ evidence, policy }) : null),
    [evidence, policy],
  );
  const locked = armedTicketId !== null;

  const thesis = selectedThesis?.summary ?? null;
  const detail = selectedThesis?.detail ?? null;
  const counterpart = selectedThesis?.debateCounterpart ?? null;
  const totalBackers = detail?.backers?.total ?? thesis?.backerCount ?? 0;
  const contextNote = detail?.contextNote ?? null;

  const cardQuery = thesis
    ? new URLSearchParams({
        assetId: String(asset.id),
        thesisId: String(thesis.id),
        preset: presetId,
        sample: String(policy.minSampleSize),
        win: String(policy.minWinRatePct),
        drift: String(policy.maxEntryDriftPct),
        trap: policy.blockExitLiquidityTraps ? "1" : "0",
        wrongif: policy.requireWrongIfTrigger ? "1" : "0",
        live: policy.requireLiveThesis ? "1" : "0",
        ...(policy.minSharpeRatio !== null ? { sharpe: String(policy.minSharpeRatio) } : {}),
      })
    : null;

  async function submit(intent: "refuse" | "arm", mode: "refuse" | "arm" | "override") {
    if (!thesis) return;
    setBusy(mode);
    setFeedback(null);
    try {
      const res = await fetch("/api/tickets", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          intent,
          assetId: asset.id,
          thesisId: thesis.id,
          policy,
          overrideReason: mode === "override" ? overrideReason.trim() : undefined,
        }),
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.ok) {
        if (json.action === "refused") {
          setRefusalLogged(true);
          setFeedback({
            tone: "ok",
            text: "Refusal logged to the Proof Ledger — a saved-capital receipt with every blocker attached.",
            href: "/ledger",
            hrefLabel: "Open Proof Ledger",
          });
        } else {
          setArmedTicketId(String(json.ticket?.id ?? "armed"));
          setOverrideOpen(false);
          setFeedback({
            tone: "ok",
            text:
              mode === "override"
                ? "Contrarian override recorded. Kill-switch ticket armed with a live snapshot."
                : "Kill-switch ticket armed. Backer snapshot and wrong-if saved.",
            href: "/watchbook",
            hrefLabel: "Open Watchbook",
          });
        }
        onActionComplete?.();
        return;
      }
      if (res.status === 422 && json?.gate) {
        if (json.entry) setRefusalLogged(true);
        setFeedback({
          tone: "err",
          text:
            json?.error?.message ??
            "Blocked by guardrails — the blocked attempt was logged to the Proof Ledger.",
          href: "/ledger",
          hrefLabel: "Open Proof Ledger",
        });
        onActionComplete?.();
        return;
      }
      setFeedback({ tone: "err", text: json?.error?.message ?? "Request failed. Try again." });
    } catch (err) {
      setFeedback({ tone: "err", text: err instanceof Error ? err.message : "Network error." });
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="animate-fade-up">
      {/* Header */}
      <div className="flex items-start justify-between gap-3 border-b border-line/80 px-4 py-4 sm:px-5">
        <div className="flex items-center gap-3">
          <div className="flex h-11 min-w-11 items-center justify-center rounded-xl border border-line2 bg-panel2 px-2 font-mono text-[11px] font-bold tracking-wide text-fg">
            {asset.symbol.slice(0, 6)}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <h2 className="font-display text-xl font-semibold leading-none text-fg">
                {asset.symbol}
              </h2>
              <span className="truncate text-[13px] text-mute">{asset.name}</span>
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-2">
              <RegimeBadge regime={regime.regime} />
              {regime.trapSide && (
                <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-mute">
                  trap side <b className="text-[#ff93a2]">{regime.trapSide.toUpperCase()}</b>
                </span>
              )}
              <span className="font-mono text-[10px] text-mute">asset #{asset.id}</span>
            </div>
          </div>
        </div>
        {gate && thesis && (
          <div className="flex shrink-0 flex-col items-end gap-1">
            <span
              className={cx(
                "inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.1em]",
                gate.verdict === "APPROVED"
                  ? "border-alpha/40 bg-alpha/10 text-alpha"
                  : "border-trap/45 bg-trap/10 text-[#ff93a2]",
              )}
            >
              {gate.verdict === "APPROVED" ? (
                <ShieldCheck className="h-3.5 w-3.5" />
              ) : (
                <ShieldAlert className="h-3.5 w-3.5" />
              )}
              Gate · {gate.verdict}
            </span>
            <span className="font-mono text-[9.5px] text-mute">
              {gate.passedCount}/{gate.totalRules} rules ·{" "}
              {presetId === "custom"
                ? "custom policy"
                : (GUARDRAIL_PRESETS.find((p) => p.id === presetId)?.label.toLowerCase() ?? "")}
            </span>
            <a
              href={`/api/card?${cardQuery?.toString() ?? ""}`}
              target="_blank"
              rel="noopener noreferrer"
              className="font-mono text-[9.5px] text-info/90 underline decoration-info/30 underline-offset-2 hover:decoration-info"
            >
              Verdict card ↗
            </a>
          </div>
        )}
      </div>

      <div className="space-y-5 px-4 py-4 sm:px-5">
        {/* Signal snapshot */}
        <section>
          <SectionTitle icon={<Info className="h-3.5 w-3.5 text-info" />}>
            Signal snapshot · live
          </SectionTitle>
          <p className="mb-2.5 text-[12.5px] leading-relaxed text-dim">{regime.headline}</p>

          <div className="space-y-2">
            {signals.smartMoney && (
              <div className="rounded-xl border border-line bg-panel2/60 p-3">
                <div className="flex items-center justify-between gap-2">
                  <MonoLabel>Smart Money vs Crowd</MonoLabel>
                  <span className="font-mono text-[10.5px] text-mute">
                    gap <b className="text-fg">{signals.smartMoney.gap.toFixed(2)}</b> pts
                  </span>
                </div>
                <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <CohortTile
                    title="Leaders · top 20% + specialists"
                    cohort={signals.smartMoney.smart}
                  />
                  <CohortTile title="Crowd · everyone else" cohort={signals.smartMoney.crowd} />
                </div>
                <p className="mt-2 text-[10.5px] leading-snug text-mute">
                  Net % = net direction ÷ eligible traders. Bars split actual long / short holder
                  counts. Prices are Centaur&apos;s latest stored quotes.
                </p>
              </div>
            )}

            {signals.crowdFade && (
              <SignalBox
                title="Crowd Fade"
                badge={
                  <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[#ff93a2]">
                    crowded {signals.crowdFade.direction} → fade {signals.crowdFade.fadeDirection}
                  </span>
                }
              >
                <span className="font-mono text-[11px] text-fg">
                  {signals.crowdFade.traderCount} traders
                </span>{" "}
                net{" "}
                <span className="font-mono text-[11px] text-fg">
                  {signed(signals.crowdFade.net, 0)}
                </span>{" "}
                · {signals.crowdFade.positionCount} positions · open return{" "}
                <span className="font-mono text-[11px]">{fmtPct(signals.crowdFade.openReturnPercent)}</span>{" "}
                · avg entry {fmtMoney(signals.crowdFade.averageEntry)} → live{" "}
                {fmtMoney(signals.crowdFade.currentPrice)}
              </SignalBox>
            )}

            {signals.earlyOpportunity && (
              <SignalBox title="Early Opportunities">
                <span className="font-mono text-[11px] text-fg">
                  {signals.earlyOpportunity.traderCount} traders {signals.earlyOpportunity.direction}
                </span>{" "}
                · move{" "}
                <span className="font-mono text-[11px] text-fg">
                  {fmtPct(signals.earlyOpportunity.movementPercent)}
                </span>{" "}
                · open return{" "}
                <span className="font-mono text-[11px]">
                  {fmtPct(signals.earlyOpportunity.openReturnPercent)}
                </span>{" "}
                · avg entry {fmtMoney(signals.earlyOpportunity.averageEntry)} → live{" "}
                {fmtMoney(signals.earlyOpportunity.currentPrice)}
              </SignalBox>
            )}

            {signals.specialistIdea && (
              <SignalBox title="Specialist Ideas">
                <span className="font-mono text-[11px] text-fg">
                  {signals.specialistIdea.specialists.length} specialists{" "}
                  {signals.specialistIdea.direction}
                </span>{" "}
                ·{" "}
                {signals.specialistIdea.specialists
                  .map(
                    (s) => `${s.winRatePercent.toFixed(0)}% win rate over ${s.evaluatedCount} evaluations`,
                  )
                  .join(" · ")}{" "}
                · {signals.specialistIdea.traderCount} holding · open return{" "}
                {fmtPct(signals.specialistIdea.openReturnPercent)}
              </SignalBox>
            )}

            {signals.trending && (
              <SignalBox title="Trending · 7D net positioning">
                <span className="font-mono text-[11px] text-fg">
                  {signals.trending.direction} {signals.trending.countBefore} →{" "}
                  {signals.trending.traderCount} traders
                </span>{" "}
                (Δ {signed(signals.trending.delta, 0)}) · net {signed(signals.trending.netBefore, 0)} →{" "}
                {signed(signals.trending.netNow, 0)} · open return{" "}
                {fmtPct(signals.trending.openReturnPercent)}
              </SignalBox>
            )}

            {!signals.smartMoney &&
              !signals.crowdFade &&
              !signals.earlyOpportunity &&
              !signals.specialistIdea &&
              !signals.trending && (
                <div className="rounded-xl border border-line bg-panel2/50 px-3 py-2.5 text-[12px] text-mute">
                  No live signal view currently flags this asset. Neutral discovery — standard
                  guardrails apply.
                </div>
              )}
          </div>
        </section>

        {/* Thesis */}
        <section>
          <SectionTitle
            icon={<FileCheck2 className="h-3.5 w-3.5 text-brand" />}
            right={
              theses.length > 0 ? (
                <span className="font-mono text-[10px] text-mute">
                  {theses.length} live {theses.length === 1 ? "thesis" : "theses"} on {asset.symbol}
                </span>
              ) : undefined
            }
          >
            Structured thesis
          </SectionTitle>

          {!thesis && (
            <div className="rounded-xl border border-dashed border-line2 bg-panel2/40 p-4">
              <div className="flex items-center gap-2 text-[13px] font-medium text-fg">
                <ShieldAlert className="h-4 w-4 text-warn" />
                No live structured thesis for {asset.symbol}
              </div>
              <p className="mt-1.5 text-[12px] leading-relaxed text-dim">
                Centaur has no live thesis for this asset right now, so there is no{" "}
                <span className="font-mono text-[11px]">wrong-if</span> to arm a kill-switch with.
                CRUX will not arm a ticket without one — pick another asset from the radar or browse
                the Live Theses tab.
              </p>
            </div>
          )}

          {thesis && (
            <>
              {theses.length > 1 && (
                <div className="mb-2.5 flex gap-1.5 overflow-x-auto pb-1 scroll-thin">
                  {theses.map((t) => {
                    const selected = t.id === thesis.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => onSelectThesis(t.id)}
                        disabled={busy !== null}
                        title={t.title}
                        className={cx(
                          "flex shrink-0 items-center gap-1.5 rounded-lg border px-2 py-1 text-[11px] transition",
                          selected
                            ? "border-brand/50 bg-brand/[0.08] text-fg"
                            : "border-line bg-panel2/40 text-dim hover:border-line2 hover:text-fg",
                          busy !== null && "cursor-not-allowed opacity-60",
                        )}
                      >
                        <span
                          className={cx(
                            "h-1.5 w-1.5 rounded-full",
                            t.side === "short"
                              ? "bg-trap"
                              : t.side === "long"
                                ? "bg-alpha"
                                : "bg-slate-400",
                          )}
                        />
                        <span className="font-mono text-[10px] text-mute">#{t.id}</span>
                        <span className="max-w-[150px] truncate">{t.title}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="rounded-xl border border-line bg-panel2/50 p-3.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <SidePill side={thesis.side} />
                  <span
                    className={cx(
                      "inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.08em]",
                      thesis.end
                        ? "border-trap/35 bg-trap/10 text-[#ff8296]"
                        : thesis.status === "active" || thesis.status === "emerging"
                          ? "border-line2 bg-white/[0.04] text-dim"
                          : "border-warn/35 bg-warn/10 text-warn",
                    )}
                  >
                    {thesis.end ? `ENDED · ${thesis.end.reason ?? "ended"}` : thesis.status}
                  </span>
                  <span className="font-mono text-[10px] text-mute">#{thesis.id}</span>
                  {thesis.category && (
                    <span className="rounded-md border border-line bg-white/[0.03] px-1.5 py-0.5 font-mono text-[10px] text-mute">
                      {thesis.category}
                    </span>
                  )}
                  {thesis.horizon && (
                    <span className="rounded-md border border-line bg-white/[0.03] px-1.5 py-0.5 font-mono text-[10px] text-mute">
                      {thesis.horizon}
                    </span>
                  )}
                  <span className="ml-auto font-mono text-[10px] text-mute">
                    imp <b className="text-dim">{thesis.importance.toFixed(1)}</b> ·{" "}
                    <b className="text-dim">{thesis.backerCount}</b> backers
                  </span>
                </div>

                <h3 className="mt-2.5 font-display text-[17px] font-semibold leading-snug text-fg">
                  {thesis.title}
                </h3>
                <p className="mt-1.5 text-[12.5px] leading-relaxed text-dim">{thesis.statement}</p>

                <div className="mt-3 grid gap-2">
                  <div className="rounded-lg border border-line bg-ink/40 p-2.5">
                    <div className="flex items-center gap-1.5">
                      <ListChecks className="h-3.5 w-3.5 text-alpha" />
                      <MonoLabel className="text-alpha/80">Must be true</MonoLabel>
                    </div>
                    <p className="mt-1 text-[12px] leading-relaxed text-fg/90">
                      {thesis.mustBeTrue?.trim() || "No explicit must-be-true condition on this thesis."}
                    </p>
                  </div>
                  <div className="rounded-lg border border-trap/35 bg-trap/[0.06] p-2.5">
                    <div className="flex items-center gap-1.5">
                      <Target className="h-3.5 w-3.5 text-trap" />
                      <MonoLabel className="text-[#ff93a2]">Wrong-if · kill-switch trigger</MonoLabel>
                    </div>
                    <p className="mt-1 text-[12.5px] font-medium leading-relaxed text-fg">
                      {thesis.wrongIf?.trim() || "No structured wrong-if on this thesis."}
                    </p>
                  </div>
                </div>

                {(thesis.debate || counterpart) && (
                  <div className="mt-2 rounded-lg border border-info/25 bg-info/[0.05] p-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <Swords className="h-3.5 w-3.5 text-info" />
                        <MonoLabel className="text-info/85">The debate · crux</MonoLabel>
                      </div>
                      {thesis.debate && (
                        <span className="font-mono text-[10px] text-mute">
                          debate #{thesis.debate.id}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-[12px] leading-relaxed text-fg/90">
                      {thesis.debate?.crux ?? "Opposing thesis on the same asset."}
                    </p>
                    {counterpart && (
                      <div className="mt-2 flex items-start gap-2 rounded-md border border-line bg-ink/50 p-2">
                        <SidePill side={counterpart.side} />
                        <div className="min-w-0">
                          <p className="text-[12px] font-medium leading-snug text-fg">
                            {counterpart.title}
                          </p>
                          <p className="mt-0.5 font-mono text-[10px] text-mute">
                            counter-thesis #{counterpart.id} · imp {counterpart.importance.toFixed(1)}{" "}
                            · {counterpart.backerCount} backers · {counterpart.status}
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {contextNote && (
                  <div className="mt-2 rounded-lg border border-line bg-ink/40 p-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <MonoLabel>Centaur web check · context note</MonoLabel>
                      <span className="font-mono text-[10px] text-mute">
                        {fmtUtcDateTime(contextNote.checkedAt)}
                      </span>
                    </div>
                    <p className="mt-1.5 text-[11.5px] leading-relaxed text-dim">
                      {contextNote.text}
                    </p>
                    {contextNote.citations && contextNote.citations.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1">
                        {contextNote.citations.slice(0, 3).map((c, i) => {
                          const url = safeUrl(c.url);
                          if (!url) return null;
                          return (
                            <ExternalA key={i} href={url} className="text-[11px]">
                              {truncate(c.title, 56)} ↗
                            </ExternalA>
                          );
                        })}
                      </div>
                    )}
                    <p className="mt-1.5 text-[10px] text-mute">
                      Untrusted web context shown beside the thesis, not part of the argument.
                    </p>
                  </div>
                )}
              </div>
            </>
          )}
        </section>

        {/* Backers */}
        {thesis && detail && backers.length > 0 && (
          <section>
            <SectionTitle
              icon={<Users className="h-3.5 w-3.5 text-info" />}
              right={
                <span className="font-mono text-[10px] text-mute">
                  {holdingCount} holding / {backers.length} listed
                </span>
              }
            >
              Backer integrity at lock
            </SectionTitle>
            <div className="rounded-xl border border-line bg-panel2/50 p-3.5">
              <div className="flex items-baseline justify-between gap-3">
                <div className="font-mono text-[11px] text-dim">
                  <b className="text-fg">{totalBackers}</b> backers ·{" "}
                  <b className="text-alpha">{holdingCount}</b> hold an open position
                </div>
                <span className="font-mono text-[10px] text-mute">
                  {totalBackers > 0 ? Math.round((holdingCount / Math.max(backers.length, 1)) * 100) : 0}% of listed hold
                </span>
              </div>
              <div className="mt-2 flex h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
                <div
                  className="h-full bg-alpha/85"
                  style={{ width: `${(holdingCount / Math.max(backers.length, 1)) * 100}%` }}
                />
              </div>
              <p className="mt-2 text-[10.5px] leading-snug text-mute">
                Backers can support a thesis with a trade view or voice without holding a position.
                CRUX snapshots both the backer count and the holding-backed backers, so attrition is
                measured against a real baseline.
              </p>

              <div className="mt-3 overflow-x-auto">
                <table className="w-full border-collapse text-left">
                  <thead>
                    <tr className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-mute">
                      <th className="pb-1.5 pr-2 font-medium">Backer (top 8 by weight)</th>
                      <th className="pb-1.5 pr-2 text-right font-medium">30D win rate · scored</th>
                      <th className="pb-1.5 text-right font-medium">Holding</th>
                    </tr>
                  </thead>
                  <tbody>
                    {backers.slice(0, 8).map((b) => {
                      const url = safeUrl(b.profileUrl);
                      return (
                        <tr key={b.traderId} className="border-t border-line/70">
                          <td className="py-1.5 pr-2">
                            <div className="flex items-center gap-1.5">
                              <span className="max-w-[170px] truncate text-[12px] font-medium text-fg">
                                {b.traderName}
                              </span>
                              {url && (
                                <a
                                  href={url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-mute transition hover:text-info"
                                  aria-label={`Open ${b.traderName} profile`}
                                >
                                  <ExternalLink className="h-3 w-3" />
                                </a>
                              )}
                            </div>
                            <div className="font-mono text-[10px] text-mute">
                              {b.handle ? `@${b.handle}` : `trader #${b.traderId}`} · wt{" "}
                              {b.weight.toFixed(1)}
                            </div>
                          </td>
                          <td className="whitespace-nowrap py-1.5 pr-2 text-right font-mono text-[11px]">
                            {b.winRate30d !== null && b.scored30d ? (
                              <>
                                <span className="text-fg">{b.winRate30d.toFixed(1)}%</span>
                                <span className="text-mute"> · {b.scored30d}</span>
                              </>
                            ) : (
                              <span className="text-mute">n/a</span>
                            )}
                          </td>
                          <td className="py-1.5 text-right">
                            <span
                              className={cx(
                                "inline-flex items-center rounded px-1.5 py-0.5 font-mono text-[9.5px] font-semibold uppercase tracking-wider",
                                b.holding
                                  ? "bg-alpha/10 text-alpha"
                                  : "bg-white/[0.04] text-mute",
                              )}
                            >
                              {b.holding ? `HOLDS ${b.holding.direction.toUpperCase()}` : "NO POSITION"}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <p className="mt-2 text-[10px] leading-snug text-mute">
                30D win rate and scored count: <span className="font-mono">/v2/traders/stats</span>{" "}
                <span className="font-mono">summary.timeBasedPerformances.30D</span>. Holding = open
                position on this asset in Centaur&apos;s backer detail (top 50 counting backers).
              </p>
            </div>
          </section>
        )}

        {/* Guardrails + gate */}
        {thesis && evidence && gate && (
          <section>
            <SectionTitle icon={<Gavel className="h-3.5 w-3.5 text-brand" />}>
              Pre-trade policy gate
            </SectionTitle>

            <GuardrailControls
              policy={policy}
              presetId={presetId}
              disabled={locked || busy !== null}
              onChange={(next, preset) => {
                setPolicy(next);
                setPresetId(preset);
                setFeedback(null);
              }}
            />

            <div
              className={cx(
                "mt-3 rounded-xl border p-3.5",
                gate.verdict === "APPROVED"
                  ? "border-alpha/35 bg-alpha/[0.06]"
                  : "border-trap/40 bg-trap/[0.07]",
              )}
            >
              <div className="flex items-start gap-2.5">
                {gate.verdict === "APPROVED" ? (
                  <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-alpha" />
                ) : (
                  <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-trap" />
                )}
                <div className="min-w-0">
                  <MonoLabel className={gate.verdict === "APPROVED" ? "text-alpha/80" : "text-[#ff93a2]"}>
                    Gate verdict · {gate.passedCount}/{gate.totalRules} rules passed
                  </MonoLabel>
                  <div
                    className={cx(
                      "mt-0.5 font-display text-[19px] font-bold leading-tight tracking-tight",
                      gate.verdict === "APPROVED" ? "text-alpha" : "text-[#ff8296]",
                    )}
                  >
                    {gate.verdict === "APPROVED"
                      ? "APPROVED — arm the kill-switch"
                      : "BLOCKED — do not enter as-is"}
                  </div>
                </div>
              </div>

              <ul className="mt-2 divide-y divide-line/70">
                {gate.evaluations.map((rule) => (
                  <RuleRow key={rule.ruleId} rule={rule} />
                ))}
              </ul>

              <div className="mt-2">
                {gate.verdict === "APPROVED" ? (
                  locked ? (
                    <div className="rounded-lg border border-alpha/35 bg-alpha/[0.08] p-3">
                      <div className="flex items-center gap-2 text-alpha">
                        <CheckCircle2 className="h-4 w-4" />
                        <span className="text-[12.5px] font-semibold">Kill-switch armed</span>
                      </div>
                      <p className="mt-1 text-[11.5px] leading-relaxed text-dim">
                        Snapshot saved: {thesis.backerCount} backers · {holdingCount} holding.
                        Ticket{" "}
                        <span className="font-mono text-[10.5px] text-fg">
                          {armedTicketId?.slice(0, 8)}
                        </span>{" "}
                        — re-check it live from the Watchbook.
                      </p>
                      <Link
                        href="/watchbook"
                        className="mt-2 inline-flex items-center gap-1 text-[12px] font-semibold text-brand hover:underline"
                      >
                        Open Kill-Switch Watchbook <ArrowUpRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => submit("arm", "arm")}
                      disabled={busy !== null}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-brand px-4 py-3 text-[13.5px] font-semibold text-[#0a0d12] shadow-[0_8px_24px_-8px_rgba(212,255,95,0.5)] transition hover:bg-[#e2ff90] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {busy === "arm" ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <ShieldCheck className="h-4 w-4" />
                      )}
                      Arm Kill-Switch Ticket
                    </button>
                  )
                ) : (
                  <>
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <button
                        type="button"
                        onClick={() => submit("refuse", "refuse")}
                        disabled={busy !== null || refusalLogged || locked}
                        className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg border border-trap/40 bg-trap/[0.1] px-3 py-2.5 text-[12.5px] font-semibold text-[#ff9aa8] transition hover:bg-trap/[0.16] disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {busy === "refuse" ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : refusalLogged ? (
                          <CheckCircle2 className="h-4 w-4" />
                        ) : (
                          <Ban className="h-4 w-4" />
                        )}
                        {refusalLogged ? "Refusal logged" : "Log refusal to Proof Ledger"}
                      </button>
                      <button
                        type="button"
                        onClick={() => setOverrideOpen((v) => !v)}
                        disabled={busy !== null || locked}
                        className="inline-flex items-center justify-center gap-2 rounded-lg border border-warn/35 px-3 py-2.5 text-[12.5px] font-semibold text-warn transition hover:bg-warn/[0.08] disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        <Gavel className="h-4 w-4" />
                        Contrarian override…
                      </button>
                    </div>

                    {overrideOpen && (
                      <div className="mt-3 rounded-lg border border-warn/30 bg-warn/[0.05] p-3">
                        <div className="flex items-center justify-between gap-2">
                          <MonoLabel className="text-warn/85">Contrarian override</MonoLabel>
                          <span className="font-mono text-[10px] text-mute">
                            {overrideReason.trim().length}/12 min chars
                          </span>
                        </div>
                        <textarea
                          value={overrideReason}
                          onChange={(e) => setOverrideReason(e.target.value)}
                          rows={3}
                          maxLength={600}
                          disabled={busy !== null}
                          placeholder="Write why you are overriding the blocked rules. Stored permanently beside every failed rule in the Proof Ledger."
                          className="mt-2 w-full resize-none rounded-lg border border-line bg-ink/70 px-2.5 py-2 text-[12px] leading-relaxed text-fg placeholder:text-mute focus:border-warn/50 focus:outline-none"
                        />
                        <p className="mt-1.5 text-[10.5px] leading-snug text-mute">
                          Logged as{" "}
                          <span className="font-mono text-warn/90">CONTRARIAN_OVERRIDE</span> with
                          all {gate.blockers.length} failed rule
                          {gate.blockers.length === 1 ? "" : "s"} attached.
                        </p>
                        <div className="mt-2 flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => submit("arm", "override")}
                            disabled={busy !== null || overrideReason.trim().length < 12}
                            className="inline-flex items-center gap-2 rounded-lg border border-warn/45 bg-warn/[0.14] px-3 py-2 text-[12px] font-semibold text-warn transition hover:bg-warn/[0.2] disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            {busy === "override" ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Gavel className="h-3.5 w-3.5" />
                            )}
                            Arm anyway with override
                          </button>
                          <button
                            type="button"
                            onClick={() => setOverrideOpen(false)}
                            disabled={busy !== null}
                            className="rounded-lg px-3 py-2 text-[12px] text-mute transition hover:text-fg"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>

              {feedback && (
                <div
                  className={cx(
                    "mt-2.5 rounded-lg border px-2.5 py-2 text-[11.5px] leading-relaxed",
                    feedback.tone === "ok"
                      ? "border-alpha/30 bg-alpha/[0.07] text-[#a9f2d6]"
                      : feedback.tone === "err"
                        ? "border-trap/35 bg-trap/[0.08] text-[#ffb3bd]"
                        : "border-line2 bg-white/[0.03] text-dim",
                  )}
                >
                  {feedback.text}
                  {feedback.href && (
                    <>
                      {" "}
                      <Link
                        href={feedback.href}
                        className="font-semibold text-brand underline underline-offset-2"
                      >
                        {feedback.hrefLabel ?? "Open"} →
                      </Link>
                    </>
                  )}
                </div>
              )}

              <p className="mt-2.5 text-[10.5px] leading-snug text-mute">
                Paper ticket only — CRUX places no orders and holds no funds. Arming snapshots the
                thesis, backers, wrong-if and policy; Sync live re-reads Centaur to decide whether
                your kill-switch fires.
              </p>
            </div>
          </section>
        )}

        {/* Provenance */}
        <footer className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-line/70 pt-3 font-mono text-[9.5px] text-mute">
          <span>Source: Centaur API v2</span>
          {requestIds.thesisDetail && (
            <span title={requestIds.thesisDetail}>detail req {requestIds.thesisDetail.slice(0, 8)}…</span>
          )}
          {requestIds.traderStats && (
            <span title={requestIds.traderStats}>stats req {requestIds.traderStats.slice(0, 8)}…</span>
          )}
          {requestIds.signals && (
            <span title={requestIds.signals}>signals req {requestIds.signals.slice(0, 8)}…</span>
          )}
          <span className="ml-auto">snapshot {fmtUtcDateTime(bundle.generatedAt)}</span>
        </footer>
      </div>
    </div>
  );
}
