"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Ban,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  FileCheck2,
  Flame,
  Gavel,
  ListChecks,
  Loader2,
  RefreshCw,
  Share2,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Swords,
  Target,
  TrendingUp,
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
import { fmtMoney, fmtPct, fmtUtcDate, fmtUtcDateTime, safeUrl, signed } from "@/lib/format";
import { GuardrailControls } from "./GuardrailControls";
import {
  REGIMES,
  RegimePill,
  SideBadge,
  avatarInitials,
  cx,
  segButton,
  tickerTone,
} from "./ui";

type SheetTab = "overview" | "thesis" | "gate";

interface InspectorSheetProps {
  bundle: InspectBundle | null;
  loading: boolean;
  error: string | null;
  onClose: () => void;
  onSelectThesis: (thesisId: number) => void;
  onRetry: () => void;
  onActionComplete?: () => void;
}

type Feedback = {
  tone: "ok" | "err";
  text: string;
  href?: string;
  hrefLabel?: string;
};

/* ------------------------------ tiny helpers ------------------------------ */

function Card({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cx("rounded-[24px] bg-white p-4 shadow-soft", className)}>{children}</div>
  );
}

const SIGNAL_TINT = {
  rose: "bg-[#ef4468]/[0.1] text-[#dc2f55]",
  green: "bg-[#0fa875]/[0.11] text-[#0a9468]",
  violet: "bg-[#5b48f5]/[0.09] text-[#4f3ef0]",
  amber: "bg-[#dd8b05]/[0.13] text-[#bd7704]",
} as const;

function SignalCard({
  icon,
  tint,
  title,
  chip,
  big,
  lines = [],
  children,
}: {
  icon: React.ReactNode;
  tint: keyof typeof SIGNAL_TINT;
  title: string;
  chip?: string;
  big?: React.ReactNode;
  lines?: React.ReactNode[];
  children?: React.ReactNode;
}) {
  return (
    <Card>
      <div className="flex items-center gap-2.5">
        <span
          className={cx(
            "flex h-9 w-9 shrink-0 items-center justify-center rounded-full",
            SIGNAL_TINT[tint],
          )}
        >
          {icon}
        </span>
        <h4 className="text-[14px] font-semibold text-fg">{title}</h4>
        {chip && (
          <span
            className={cx(
              "ml-auto rounded-full px-2.5 py-1 text-[10.5px] font-semibold leading-none",
              SIGNAL_TINT[tint],
            )}
          >
            {chip}
          </span>
        )}
      </div>
      {children}
      {(big || lines.length > 0) && (
        <div className="mt-3">
          {big && (
            <div className="font-display text-[26px] font-bold leading-none tracking-tight text-fg">
              {big}
            </div>
          )}
          {lines.map((line, i) => (
            <p key={i} className={cx("text-[12.5px] leading-relaxed text-[#5e5b71]", i === 0 && big ? "mt-1.5" : "mt-0.5")}>
              {line}
            </p>
          ))}
        </div>
      )}
    </Card>
  );
}

function CohortCol({
  label,
  sub,
  cohort,
}: {
  label: string;
  sub: string;
  cohort: SmartMoneyCohort;
}) {
  const total = Math.max(cohort.longs + cohort.shorts, 1);
  const longShare = (cohort.longs / total) * 100;
  return (
    <div className="min-w-0">
      <div className="flex items-center justify-between gap-1.5">
        <span className="text-[12.5px] font-semibold text-fg">{label}</span>
        <SideBadge side={cohort.direction} />
      </div>
      <p className="mt-0.5 truncate text-[10.5px] text-mute">{sub}</p>
      <div className="mt-2.5 flex h-2 overflow-hidden rounded-full bg-[#f1eff7]">
        <span className="h-full bg-[#0fa875]/85" style={{ width: `${longShare}%` }} />
        <span className="h-full bg-[#ef4468]/85" style={{ width: `${100 - longShare}%` }} />
      </div>
      <div className="mt-2 font-display text-[17px] font-bold leading-none">
        <span className="text-[#0a9468]">{cohort.longs}L</span>
        <span className="mx-1 text-[#c9c6d8]">·</span>
        <span className="text-[#dc2f55]">{cohort.shorts}S</span>
      </div>
      <p className="mt-1 text-[11px] leading-snug text-mute">
        {cohort.eligibleCount} eligible · net {signed(cohort.netPercent)}%
      </p>
    </div>
  );
}

function RuleRow({ rule }: { rule: RuleEvaluation }) {
  return (
    <li className="py-3 first:pt-1 last:pb-0">
      <div className="flex items-start gap-2.5">
        {rule.passed ? (
          <CheckCircle2 className="mt-0.5 h-[18px] w-[18px] shrink-0 text-[#0fa875]" />
        ) : (
          <XCircle className="mt-0.5 h-[18px] w-[18px] shrink-0 text-[#ef4468]" />
        )}
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-[13.5px] font-medium leading-snug text-fg">{rule.label}</span>
            <span
              className={cx(
                "shrink-0 text-[11.5px] font-semibold",
                rule.passed ? "text-[#0a9468]" : "text-[#dc2f55]",
              )}
            >
              {rule.passed ? "Pass" : "Block"}
            </span>
          </div>
          <p className="mt-0.5 break-words text-[12px] leading-snug text-mute">{rule.actualDisplay}</p>
          {!rule.passed ? (
            <>
              <p className="mt-1.5 break-words text-[12.5px] leading-snug text-[#b8324f]">
                {rule.reason}
              </p>
              <p className="mt-1 break-words text-[11px] leading-snug text-mute">
                Needs: {rule.thresholdDisplay}
              </p>
            </>
          ) : (
            <details className="group mt-1">
              <summary className="inline-flex cursor-pointer items-center gap-1 text-[11.5px] font-medium text-mute transition hover:text-[#5e5b71]">
                Details
                <ChevronDown className="h-3 w-3 transition group-open:rotate-180" />
              </summary>
              <p className="mt-1 break-words text-[11.5px] leading-snug text-mute">
                Needs: {rule.thresholdDisplay}
              </p>
              <p className="mt-0.5 break-words text-[11.5px] leading-snug text-[#5e5b71]">
                {rule.reason}
              </p>
            </details>
          )}
        </div>
      </div>
    </li>
  );
}

function SheetSkeleton() {
  return (
    <div className="animate-pulse space-y-3 px-1 pt-3">
      <div className="flex items-center gap-3.5">
        <div className="h-12 w-12 rounded-[18px] bg-[#e6e3f0]" />
        <div className="space-y-2">
          <div className="h-7 w-28 rounded-full bg-[#e6e3f0]" />
          <div className="h-3 w-36 rounded-full bg-[#eceae5]" />
        </div>
      </div>
      <div className="h-10 rounded-full bg-[#e9e6f2]" />
      <div className="h-24 rounded-[24px] bg-white" />
      <div className="h-36 rounded-[24px] bg-white" />
      <div className="h-28 rounded-[24px] bg-white" />
      <p className="pt-2 text-center text-[12px] text-mute">Loading live Centaur data…</p>
    </div>
  );
}

/* ------------------------------ main sheet -------------------------------- */

export function InspectorSheet({
  bundle,
  loading,
  error,
  onClose,
  onSelectThesis,
  onRetry,
  onActionComplete,
}: InspectorSheetProps) {
  const [tab, setTab] = useState<SheetTab>("overview");
  const [presetId, setPresetId] = useState<PolicyPresetId | "custom">("discipline");
  const [policy, setPolicy] = useState<GuardrailPolicy>(() => policyForPreset("discipline"));
  const [busy, setBusy] = useState<"refuse" | "arm" | "override" | null>(null);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [overrideOpen, setOverrideOpen] = useState(false);
  const [overrideReason, setOverrideReason] = useState("");
  const [armedTicketId, setArmedTicketId] = useState<string | null>(null);
  const [refusalLogged, setRefusalLogged] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [onClose]);

  const gate = bundle?.evidence ? evaluatePolicyGate({ evidence: bundle.evidence, policy }) : null;

  const asset = bundle?.asset ?? null;
  const regime = bundle?.regime ?? null;
  const signals = bundle?.signals ?? {};
  const theses = bundle?.theses ?? [];
  const selectedThesis = bundle?.selectedThesis ?? null;
  const thesis = selectedThesis?.summary ?? null;
  const detail = selectedThesis?.detail ?? null;
  const counterpart = selectedThesis?.debateCounterpart ?? null;
  const backers = bundle?.backers ?? [];
  const holdingCount = bundle?.holdingCount ?? 0;
  const totalBackers = detail?.backers?.total ?? thesis?.backerCount ?? 0;
  const contextNote = detail?.contextNote ?? null;
  const requestIds = bundle?.requestIds ?? {};

  const presetLabel =
    presetId === "custom"
      ? "custom policy"
      : (GUARDRAIL_PRESETS.find((p) => p.id === presetId)?.label.toLowerCase() ?? "discipline");

  const cardQuery =
    asset && thesis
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
    if (!asset || !thesis) return;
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
            text: "Refusal logged to the Proof Ledger.",
            href: "/ledger",
            hrefLabel: "Open ledger",
          });
        } else {
          setArmedTicketId(String(json.ticket?.id ?? "armed"));
          setOverrideOpen(false);
          setFeedback({
            tone: "ok",
            text:
              mode === "override"
                ? "Override recorded — kill-switch ticket armed."
                : "Kill-switch ticket armed.",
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
          text: json?.error?.message ?? "Blocked by guardrails.",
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

  const approved = gate?.verdict === "APPROVED";
  const tabItems: { key: SheetTab; label: string; dot?: string }[] = [
    { key: "overview", label: "Overview" },
    { key: "thesis", label: "Thesis" },
    {
      key: "gate",
      label: "Gate",
      dot: gate ? (approved ? "bg-[#0fa875]" : "bg-[#ef4468]") : undefined,
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Gatekeeper inspector"
    >
      <button
        type="button"
        aria-label="Close inspector"
        onClick={onClose}
        className="animate-fade absolute inset-0 cursor-default bg-[#17151f]/35 backdrop-blur-[2px]"
      />
      <div className="animate-sheet-in relative z-10 flex max-h-[93vh] w-full flex-col overflow-hidden rounded-t-[32px] bg-[#f2f1f7] shadow-[0_-10px_60px_-12px_rgba(23,21,31,0.35)] sm:max-h-[88vh] sm:max-w-[760px] sm:rounded-[32px] sm:shadow-[0_30px_80px_-20px_rgba(23,21,31,0.45)]">
        <div className="mx-auto mt-2.5 h-1.5 w-11 shrink-0 rounded-full bg-[#d7d4e5] sm:hidden" />

        {/* Top bar */}
        <div className="flex shrink-0 items-center gap-3 px-4 pb-2 pt-2 sm:px-6 sm:pt-5">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close inspector"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-fg shadow-soft transition hover:bg-[#faf9fd] active:scale-95"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <div className="min-w-0 flex-1 text-center">
            <div className="truncate text-[15px] font-semibold text-fg">
              {asset ? `${asset.symbol} · ${asset.name}` : "Gatekeeper"}
            </div>
            <div className="mt-0.5 text-[11.5px] text-mute">
              {asset ? "Live Centaur data" : "Loading live data…"}
            </div>
          </div>
          {asset && thesis && cardQuery ? (
            <a
              href={`/api/card?${cardQuery.toString()}`}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Open shareable verdict card"
              title="Shareable verdict card"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-[#4f3ef0] shadow-soft transition hover:bg-[#faf9fd] active:scale-95"
            >
              <Share2 className="h-[18px] w-[18px]" />
            </a>
          ) : (
            <span className="h-10 w-10 shrink-0" />
          )}
        </div>

        {/* Scrollable content */}
        <div className="scroll-thin relative min-h-0 flex-1 overflow-y-auto px-4 pb-8 pt-1 sm:px-6">
          {loading && (
            <div className="pointer-events-none absolute inset-x-0 top-0 z-20 h-1 overflow-hidden">
              <div className="animate-sweep h-full w-1/3 rounded-full bg-[#5b48f5]" />
            </div>
          )}

          {!bundle && loading && <SheetSkeleton />}

          {!bundle && !loading && error && (
            <div className="mt-4 rounded-[24px] bg-[#ef4468]/[0.08] p-5 text-center">
              <AlertTriangle className="mx-auto h-6 w-6 text-[#dc2f55]" />
              <p className="mt-2 text-[14px] font-semibold text-fg">Could not load this setup</p>
              <p className="mt-1 break-words text-[12.5px] leading-relaxed text-[#5e5b71]">
                {error}
              </p>
              <button
                type="button"
                onClick={onRetry}
                className="mt-4 inline-flex items-center gap-2 rounded-full bg-white px-4 py-2.5 text-[13px] font-semibold text-fg shadow-soft"
              >
                <RefreshCw className="h-3.5 w-3.5" /> Try again
              </button>
            </div>
          )}

          {bundle && error && !loading && (
            <div className="mt-2 flex items-center gap-2 rounded-[16px] bg-[#ef4468]/[0.08] px-3.5 py-2.5 text-[12px] text-[#b8324f]">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
              <span className="min-w-0 flex-1 break-words">{error}</span>
              <button type="button" onClick={onRetry} className="shrink-0 font-semibold underline">
                Retry
              </button>
            </div>
          )}

          {bundle && asset && regime && (
            <div className={cx("transition-opacity", loading && "opacity-60")}>
              {/* Hero */}
              <div className="flex items-start gap-3.5 px-1 pt-2">
                <span
                  className={cx(
                    "flex h-12 w-12 shrink-0 items-center justify-center rounded-[18px] font-display text-[13px] font-bold tracking-tight",
                    REGIMES[regime.regime].tile,
                  )}
                >
                  {asset.symbol.slice(0, 4).toUpperCase()}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h2 className="truncate font-display text-[28px] font-bold leading-none tracking-tight text-fg">
                        {asset.symbol}
                      </h2>
                      <p className="mt-1.5 truncate text-[13px] text-mute">{asset.name}</p>
                    </div>
                    {gate && thesis && (
                      <span
                        className={cx(
                          "inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-bold leading-none",
                          approved
                            ? "bg-[#0fa875]/[0.11] text-[#0a9468]"
                            : "bg-[#ef4468]/[0.11] text-[#dc2f55]",
                        )}
                      >
                        {approved ? (
                          <ShieldCheck className="h-3.5 w-3.5" />
                        ) : (
                          <ShieldAlert className="h-3.5 w-3.5" />
                        )}
                        GATE · {approved ? "APPROVED" : "BLOCKED"}
                      </span>
                    )}
                  </div>
                  <div className="mt-2.5 flex flex-wrap items-center gap-2">
                    <RegimePill regime={regime.regime} />
                    {regime.trapSide && (
                      <span className="text-[12px] text-mute">
                        trap side{" "}
                        <b className="font-semibold text-fg">{regime.trapSide.toUpperCase()}</b>
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Segmented tabs — sticky while scrolling the sheet */}
              <div className="sticky top-0 z-10 -mx-4 mt-4 bg-[#f2f1f7]/92 px-4 py-2 backdrop-blur-xl sm:-mx-6 sm:px-6">
                <div className="flex rounded-full bg-[#e9e6f2] p-1">
                  {tabItems.map((item) => (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => setTab(item.key)}
                      aria-pressed={tab === item.key}
                      className={cx("flex-1", segButton(tab === item.key))}
                    >
                      {item.dot && <span className={cx("h-1.5 w-1.5 rounded-full", item.dot)} />}
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* ============================== OVERVIEW ============================== */}
              {tab === "overview" && (
                <div className="animate-fade space-y-3 pt-2">
                  {gate && thesis ? (
                    <button
                      type="button"
                      onClick={() => setTab("gate")}
                      className={cx(
                        "flex w-full items-center gap-3 rounded-[24px] p-4 text-left transition active:scale-[0.99]",
                        approved ? "bg-[#0fa875]/[0.09]" : "bg-[#ef4468]/[0.08]",
                      )}
                    >
                      <span
                        className={cx(
                          "flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white",
                          approved ? "bg-[#0fa875]" : "bg-[#ef4468]",
                        )}
                      >
                        {approved ? (
                          <ShieldCheck className="h-5 w-5" />
                        ) : (
                          <ShieldAlert className="h-5 w-5" />
                        )}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[14px] font-semibold text-fg">
                          {approved
                            ? `Approved under ${presetLabel}`
                            : `Blocked under ${presetLabel}`}
                        </span>
                        <span className="mt-0.5 block truncate text-[12px] text-[#5e5b71]">
                          {approved
                            ? `${gate.passedCount}/${gate.totalRules} guardrails passed · review & arm`
                            : `Failed: ${gate.blockers.map((b) => b.label).join(", ")}`}
                        </span>
                      </span>
                      <ChevronRight className="h-4 w-4 shrink-0 text-mute" />
                    </button>
                  ) : (
                    <Card className="text-[13px] leading-relaxed text-[#5e5b71]">
                      No live structured thesis on {asset.symbol} right now, so there is nothing to
                      arm. The live signals below still tell you which side is crowded.
                    </Card>
                  )}

                  <div className="flex items-baseline justify-between px-1 pt-2">
                    <h3 className="text-[16px] font-semibold text-fg">Why it&apos;s flagged</h3>
                    <span className="text-[11.5px] text-mute">live Centaur signals</span>
                  </div>
                  <p className="px-1 text-[13.5px] leading-relaxed text-[#5e5b71]">
                    {regime.headline}
                  </p>

                  {signals.smartMoney && (
                    <Card>
                      <div className="flex items-center gap-2.5">
                        <span
                          className={cx(
                            "flex h-9 w-9 shrink-0 items-center justify-center rounded-full",
                            SIGNAL_TINT.violet,
                          )}
                        >
                          <Users className="h-[18px] w-[18px]" />
                        </span>
                        <h4 className="text-[14px] font-semibold text-fg">Smart Money vs Crowd</h4>
                        <span className="ml-auto rounded-full bg-[#f3f1fa] px-2.5 py-1 text-[11px] font-semibold leading-none text-[#5e5b71]">
                          gap {signals.smartMoney.gap.toFixed(2)} pts
                        </span>
                      </div>
                      <div className="mt-4 grid grid-cols-2 gap-4">
                        <CohortCol
                          label="Leaders"
                          sub="top 20% + specialists"
                          cohort={signals.smartMoney.smart}
                        />
                        <CohortCol label="Crowd" sub="everyone else" cohort={signals.smartMoney.crowd} />
                      </div>
                      <p className="mt-3 text-[11.5px] leading-snug text-mute">
                        L = long holders · S = short holders · net % = net direction ÷ eligible
                        traders.
                      </p>
                    </Card>
                  )}

                  {signals.crowdFade && (
                    <SignalCard
                      icon={<Flame className="h-[18px] w-[18px]" />}
                      tint="rose"
                      title="Crowd Fade"
                      chip={`${signals.crowdFade.direction} → fade ${signals.crowdFade.fadeDirection}`}
                      big={
                        <>
                          {signals.crowdFade.traderCount} traders{" "}
                          <span className="ml-1 align-middle font-sans text-[14px] font-semibold text-[#dc2f55]">
                            net {signed(signals.crowdFade.net, 0)}
                          </span>
                        </>
                      }
                      lines={[
                        `Open return ${fmtPct(signals.crowdFade.openReturnPercent)} · avg entry ${fmtMoney(
                          signals.crowdFade.averageEntry,
                        )} → live ${fmtMoney(signals.crowdFade.currentPrice)}`,
                        "Crowd is stacked on one side — late entries on that side risk becoming exit liquidity.",
                      ]}
                    />
                  )}

                  {signals.earlyOpportunity && (
                    <SignalCard
                      icon={<Sparkles className="h-[18px] w-[18px]" />}
                      tint="green"
                      title="Early Opportunity"
                      chip={`${signals.earlyOpportunity.traderCount} traders ${signals.earlyOpportunity.direction}`}
                      big={fmtPct(signals.earlyOpportunity.movementPercent)}
                      lines={[
                        `Open return ${fmtPct(signals.earlyOpportunity.openReturnPercent)} · avg entry ${fmtMoney(
                          signals.earlyOpportunity.averageEntry,
                        )} → live ${fmtMoney(signals.earlyOpportunity.currentPrice)}`,
                        "Lightly held and moving in the traders' direction before the crowd arrives.",
                      ]}
                    />
                  )}

                  {signals.specialistIdea && (
                    <SignalCard
                      icon={<Activity className="h-[18px] w-[18px]" />}
                      tint="violet"
                      title="Specialist Ideas"
                      chip={`${signals.specialistIdea.specialists.length} specialists ${signals.specialistIdea.direction}`}
                    >
                      <div className="mt-3 flex flex-wrap gap-2">
                        {signals.specialistIdea.specialists.map((s) => (
                          <span
                            key={s.traderId}
                            className="rounded-full bg-[#f3f1fa] px-2.5 py-1 text-[11.5px] font-medium text-[#5e5b71]"
                          >
                            {s.winRatePercent.toFixed(0)}% win rate · {s.evaluatedCount} evals
                          </span>
                        ))}
                      </div>
                      <p className="mt-2.5 text-[12.5px] leading-relaxed text-[#5e5b71]">
                        {signals.specialistIdea.traderCount} holder
                        {signals.specialistIdea.traderCount === 1 ? "" : "s"} · open return{" "}
                        {fmtPct(signals.specialistIdea.openReturnPercent)}
                      </p>
                    </SignalCard>
                  )}

                  {signals.trending && (
                    <SignalCard
                      icon={<TrendingUp className="h-[18px] w-[18px]" />}
                      tint="amber"
                      title="Trending · 7D"
                      chip={`net ${signals.trending.direction}`}
                      big={
                        <>
                          {signals.trending.countBefore}
                          <ArrowRight className="mx-1.5 inline h-5 w-5 text-mute" />
                          {signals.trending.traderCount}{" "}
                          <span className="ml-1 align-middle font-sans text-[13px] font-medium text-mute">
                            traders
                          </span>
                        </>
                      }
                      lines={[
                        `Net ${signed(signals.trending.netBefore, 0)} → ${signed(
                          signals.trending.netNow,
                          0,
                        )} (Δ ${signed(signals.trending.delta, 0)}) · open return ${fmtPct(
                          signals.trending.openReturnPercent,
                        )}`,
                        "Net positioning is accelerating — the crowd is building.",
                      ]}
                    />
                  )}

                  {!signals.smartMoney &&
                    !signals.crowdFade &&
                    !signals.earlyOpportunity &&
                    !signals.specialistIdea &&
                    !signals.trending && (
                      <Card className="text-[13px] leading-relaxed text-[#5e5b71]">
                        No live signal view currently flags {asset.symbol}. It&apos;s in neutral
                        discovery — standard guardrails apply.
                      </Card>
                    )}
                </div>
              )}

              {/* =============================== THESIS =============================== */}
              {tab === "thesis" && (
                <div className="animate-fade space-y-3 pt-2">
                  {!thesis && (
                    <Card className="text-center">
                      <FileCheck2 className="mx-auto h-6 w-6 text-mute" />
                      <p className="mt-2 text-[14px] font-semibold text-fg">
                        No live thesis on {asset.symbol}
                      </p>
                      <p className="mt-1 text-[12.5px] leading-relaxed text-[#5e5b71]">
                        Centaur has no structured thesis for this asset right now, so there is no
                        wrong-if to watch.
                      </p>
                    </Card>
                  )}

                  {thesis && (
                    <>
                      {theses.length > 1 && (
                        <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:-mx-6 sm:px-6">
                          {theses.map((t) => {
                            const active = t.id === thesis.id;
                            return (
                              <button
                                key={t.id}
                                type="button"
                                onClick={() => onSelectThesis(t.id)}
                                disabled={busy !== null}
                                title={t.title}
                                className={cx(
                                  "flex shrink-0 items-center gap-1.5 rounded-full px-3 py-2 text-[12px] transition active:scale-[0.97]",
                                  active
                                    ? "bg-[#5b48f5] font-semibold text-white shadow-[0_8px_18px_-8px_rgba(91,72,245,0.65)]"
                                    : "bg-white font-medium text-[#5e5b71] shadow-soft hover:text-fg",
                                )}
                              >
                                <span
                                  className={cx(
                                    "h-1.5 w-1.5 rounded-full",
                                    t.side === "short"
                                      ? "bg-[#ef4468]"
                                      : t.side === "long"
                                        ? "bg-[#0fa875]"
                                        : "bg-[#918ea4]",
                                    active && "bg-white",
                                  )}
                                />
                                <span className={cx(active ? "text-white/80" : "text-mute", "text-[11px] font-medium")}>
                                  #{t.id}
                                </span>
                                <span className="max-w-[150px] truncate">{t.title}</span>
                              </button>
                            );
                          })}
                        </div>
                      )}

                      <Card>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <SideBadge side={thesis.side} />
                          <span
                            className={cx(
                              "rounded-full px-2 py-0.5 text-[10.5px] font-semibold",
                              thesis.end
                                ? "bg-[#ef4468]/[0.1] text-[#dc2f55]"
                                : thesis.status === "active" || thesis.status === "emerging"
                                  ? "bg-[#0fa875]/[0.11] text-[#0a9468]"
                                  : "bg-[#dd8b05]/[0.13] text-[#bd7704]",
                            )}
                          >
                            {thesis.end
                              ? `Ended · ${thesis.end.reason ?? "ended"}`
                              : thesis.status.charAt(0).toUpperCase() + thesis.status.slice(1)}
                          </span>
                          <span className="text-[11.5px] text-mute">
                            #{thesis.id}
                            {thesis.category ? ` · ${thesis.category}` : ""}
                            {thesis.horizon ? ` · ${thesis.horizon}` : ""}
                          </span>
                          <span className="ml-auto text-[11.5px] text-mute">
                            <b className="font-semibold text-fg">{thesis.backerCount}</b> backers
                          </span>
                        </div>
                        <h3 className="mt-2.5 font-display text-[19px] font-semibold leading-snug tracking-tight text-fg">
                          {thesis.title}
                        </h3>
                        <p className="mt-2 text-[13.5px] leading-relaxed text-[#5e5b71]">
                          {thesis.statement}
                        </p>

                        <div className="mt-4 space-y-2.5">
                          <div className="rounded-[18px] bg-[#0fa875]/[0.07] p-3.5">
                            <div className="flex items-center gap-1.5 text-[12px] font-semibold text-[#0a9468]">
                              <ListChecks className="h-4 w-4" /> Must be true
                            </div>
                            <p className="mt-1.5 text-[13px] leading-relaxed text-fg/90">
                              {thesis.mustBeTrue?.trim() ||
                                "No explicit must-be-true condition on this thesis."}
                            </p>
                          </div>
                          <div className="rounded-[18px] bg-[#ef4468]/[0.07] p-3.5">
                            <div className="flex items-center gap-1.5 text-[12px] font-semibold text-[#dc2f55]">
                              <Target className="h-4 w-4" /> Thesis breaks if
                            </div>
                            <p className="mt-1.5 text-[13.5px] font-medium leading-relaxed text-fg">
                              {thesis.wrongIf?.trim() || "No structured wrong-if on this thesis."}
                            </p>
                          </div>
                        </div>
                      </Card>

                      {(thesis.debate || counterpart) && (
                        <Card>
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span
                                className={cx(
                                  "flex h-9 w-9 items-center justify-center rounded-full",
                                  SIGNAL_TINT.violet,
                                )}
                              >
                                <Swords className="h-[18px] w-[18px]" />
                              </span>
                              <h4 className="text-[14px] font-semibold text-fg">The debate</h4>
                            </div>
                            {thesis.debate && (
                              <span className="text-[11.5px] text-mute">#{thesis.debate.id}</span>
                            )}
                          </div>
                          <p className="mt-2.5 text-[13.5px] leading-relaxed text-fg/90">
                            {thesis.debate?.crux ?? "Opposing thesis on the same asset."}
                          </p>
                          {counterpart && (
                            <div className="mt-3 rounded-[18px] bg-[#f7f6fb] p-3">
                              <div className="flex items-center gap-2">
                                <SideBadge side={counterpart.side} />
                                <span className="text-[11.5px] text-mute">
                                  counter-thesis #{counterpart.id}
                                </span>
                              </div>
                              <p className="mt-1.5 text-[13px] font-medium leading-snug text-fg">
                                {counterpart.title}
                              </p>
                              <p className="mt-1 text-[11.5px] text-mute">
                                {counterpart.backerCount} backers · {counterpart.status}
                              </p>
                            </div>
                          )}
                        </Card>
                      )}

                      {contextNote && (
                        <details className="group rounded-[24px] bg-white shadow-soft">
                          <summary className="flex cursor-pointer items-center gap-2.5 p-4">
                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#3b82f6]/[0.1] text-[#2563eb]">
                              <FileCheck2 className="h-[18px] w-[18px]" />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block text-[14px] font-semibold text-fg">
                                Web check
                              </span>
                              <span className="mt-0.5 block text-[11.5px] text-mute">
                                {fmtUtcDate(contextNote.checkedAt)}
                                {contextNote.citations?.length
                                  ? ` · ${contextNote.citations.length} source${
                                      contextNote.citations.length === 1 ? "" : "s"
                                    }`
                                  : ""}
                              </span>
                            </span>
                            <ChevronDown className="h-4 w-4 shrink-0 text-mute transition group-open:rotate-180" />
                          </summary>
                          <div className="px-4 pb-4">
                            <p className="text-[12.5px] leading-relaxed text-[#5e5b71]">
                              {contextNote.text}
                            </p>
                            {contextNote.citations && contextNote.citations.length > 0 && (
                              <div className="mt-3 space-y-2">
                                {contextNote.citations.slice(0, 4).map((c, i) => {
                                  const url = safeUrl(c.url);
                                  if (!url) return null;
                                  return (
                                    <a
                                      key={i}
                                      href={url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="flex items-start gap-2 rounded-[14px] bg-[#f7f6fb] px-3 py-2 text-[12px] font-medium leading-snug text-[#4f3ef0] transition hover:bg-[#efedf6]"
                                    >
                                      <span className="min-w-0 flex-1">{c.title}</span>
                                      <ExternalLink className="mt-0.5 h-3.5 w-3.5 shrink-0 opacity-70" />
                                    </a>
                                  );
                                })}
                              </div>
                            )}
                            <p className="mt-2.5 text-[11px] leading-snug text-mute">
                              Web context shown beside the thesis, not part of the trader&apos;s
                              argument.
                            </p>
                          </div>
                        </details>
                      )}

                      {detail && backers.length > 0 && (
                        <Card>
                          <div className="flex items-baseline justify-between gap-2">
                            <h4 className="text-[15px] font-semibold text-fg">
                              Backers{" "}
                              <span className="text-[12.5px] font-normal text-mute">
                                {totalBackers} total
                              </span>
                            </h4>
                            <span className="text-[12px] font-medium text-[#0a9468]">
                              {holdingCount} hold a position
                            </span>
                          </div>
                          <div className="mt-3 h-2 overflow-hidden rounded-full bg-[#efedf6]">
                            <div
                              className="h-full rounded-full bg-[#5b48f5]"
                              style={{
                                width: `${Math.min(
                                  100,
                                  (holdingCount / Math.max(backers.length, 1)) * 100,
                                )}%`,
                              }}
                            />
                          </div>
                          <p className="mt-1.5 text-[11.5px] leading-snug text-mute">
                            {holdingCount} of the top {backers.length} backers actually hold an open
                            position. Voices and trade views count too — so CRUX snapshots both.
                          </p>

                          <BackerList rows={backers.slice(0, 6)} />
                          {backers.length > 6 && (
                            <details className="group mt-1">
                              <summary className="flex cursor-pointer items-center justify-center gap-1 rounded-full bg-[#f7f6fb] py-2.5 text-[12.5px] font-semibold text-[#4f3ef0] transition hover:bg-[#efedf6]">
                                Show all {backers.length} backers
                                <ChevronDown className="h-3.5 w-3.5 transition group-open:rotate-180" />
                              </summary>
                              <BackerList rows={backers.slice(6)} showTopDivider />
                            </details>
                          )}
                          <p className="mt-2.5 text-[11px] leading-snug text-mute">
                            Win rate = 30-day scored positions from Centaur trader stats.
                          </p>
                        </Card>
                      )}
                    </>
                  )}
                </div>
              )}

              {/* ================================ GATE ================================ */}
              {tab === "gate" && (
                <div className="animate-fade space-y-3 pt-2">
                  {!thesis || !gate ? (
                    <Card className="text-center">
                      <ShieldAlert className="mx-auto h-6 w-6 text-mute" />
                      <p className="mt-2 text-[14px] font-semibold text-fg">
                        Nothing to gate on {asset.symbol}
                      </p>
                      <p className="mt-1 text-[12.5px] leading-relaxed text-[#5e5b71]">
                        CRUX only arms a kill-switch against a live structured thesis with a
                        wrong-if. Check the other assets on the radar.
                      </p>
                    </Card>
                  ) : (
                    <>
                      {/* Verdict hero */}
                      <div
                        className={cx(
                          "rounded-[26px] p-5",
                          approved ? "bg-[#0fa875]/[0.09]" : "bg-[#ef4468]/[0.08]",
                        )}
                      >
                        <div className="flex items-center gap-3">
                          <span
                            className={cx(
                              "flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-white",
                              approved ? "bg-[#0fa875]" : "bg-[#ef4468]",
                            )}
                          >
                            {approved ? (
                              <ShieldCheck className="h-6 w-6" />
                            ) : (
                              <ShieldAlert className="h-6 w-6" />
                            )}
                          </span>
                          <div className="min-w-0">
                            <div
                              className={cx(
                                "text-[12px] font-semibold",
                                approved ? "text-[#0a9468]" : "text-[#dc2f55]",
                              )}
                            >
                              Gate verdict · {gate.passedCount} of {gate.totalRules} rules passed
                            </div>
                            <div
                              className={cx(
                                "mt-0.5 font-display text-[28px] font-bold leading-none tracking-tight",
                                approved ? "text-[#0a9468]" : "text-[#dc2f55]",
                              )}
                            >
                              {approved ? "Approved" : "Blocked"}
                            </div>
                          </div>
                        </div>
                        <p className="mt-3 text-[13px] leading-relaxed text-[#5e5b71]">
                          {approved
                            ? `This thesis clears your ${presetLabel} guardrails. Arm the kill-switch to watch its wrong-if and backers.`
                            : `Do not enter as-is under ${presetLabel}. Fix what failed, switch presets, or log a documented override.`}
                        </p>
                      </div>

                      {/* Guardrails */}
                      <Card>
                        <div className="flex items-baseline justify-between gap-2">
                          <h3 className="text-[15px] font-semibold text-fg">Guardrails</h3>
                          <span className="text-[11.5px] text-mute">
                            deterministic · server re-checked
                          </span>
                        </div>
                        <div className="mt-3">
                          <GuardrailControls
                            policy={policy}
                            presetId={presetId}
                            disabled={armedTicketId !== null || busy !== null}
                            onChange={(next, preset) => {
                              setPolicy(next);
                              setPresetId(preset);
                              setFeedback(null);
                            }}
                          />
                        </div>
                      </Card>

                      {/* Rules */}
                      <Card>
                        <div className="flex items-baseline justify-between gap-2">
                          <h3 className="text-[15px] font-semibold text-fg">Rule checks</h3>
                          <span className="text-[11.5px] text-mute">
                            {gate.passedCount}/{gate.totalRules} passed
                          </span>
                        </div>
                        <ul className="mt-2 divide-y divide-line">
                          {gate.evaluations.map((rule) => (
                            <RuleRow key={rule.ruleId} rule={rule} />
                          ))}
                        </ul>
                      </Card>

                      {/* Actions */}
                      <div className="space-y-2.5 pt-1">
                        {approved ? (
                          armedTicketId ? (
                            <div className="rounded-[24px] bg-[#0fa875]/[0.09] p-4">
                              <div className="flex items-center gap-2 text-[14px] font-semibold text-[#0a9468]">
                                <CheckCircle2 className="h-5 w-5" /> Kill-switch armed
                              </div>
                              <p className="mt-1.5 text-[12.5px] leading-relaxed text-[#5e5b71]">
                                Snapshot saved: {thesis.backerCount} backers · {holdingCount}{" "}
                                holding. Ticket{" "}
                                <span className="font-mono text-[11px] text-fg">
                                  {armedTicketId.slice(0, 8)}
                                </span>
                                .
                              </p>
                              <Link
                                href="/watchbook"
                                className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-[#5b48f5] px-4 py-2.5 text-[13px] font-semibold text-white shadow-hero"
                              >
                                Open Watchbook <ArrowRight className="h-3.5 w-3.5" />
                              </Link>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => submit("arm", "arm")}
                              disabled={busy !== null}
                              className="flex h-13 w-full items-center justify-center gap-2 rounded-full bg-[#5b48f5] px-5 py-3.5 text-[15px] font-semibold text-white shadow-hero transition hover:bg-[#4d3ce6] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
                            >
                              {busy === "arm" ? (
                                <Loader2 className="h-4.5 w-4.5 animate-spin" />
                              ) : (
                                <ShieldCheck className="h-4.5 w-4.5" />
                              )}
                              Arm Kill-Switch Ticket
                            </button>
                          )
                        ) : (
                          <>
                            <div className="grid gap-2.5 sm:grid-cols-2">
                              <button
                                type="button"
                                onClick={() => submit("refuse", "refuse")}
                                disabled={busy !== null || refusalLogged || armedTicketId !== null}
                                className="flex items-center justify-center gap-2 rounded-full bg-[#17151f] px-4 py-3.5 text-[14px] font-semibold text-white shadow-[0_14px_30px_-14px_rgba(23,21,31,0.6)] transition hover:bg-[#262331] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-55"
                              >
                                {busy === "refuse" ? (
                                  <Loader2 className="h-4 w-4 animate-spin" />
                                ) : refusalLogged ? (
                                  <CheckCircle2 className="h-4 w-4" />
                                ) : (
                                  <Ban className="h-4 w-4" />
                                )}
                                {refusalLogged ? "Refusal logged" : "Log refusal"}
                              </button>
                              <button
                                type="button"
                                onClick={() => setOverrideOpen((v) => !v)}
                                disabled={busy !== null || armedTicketId !== null}
                                className="flex items-center justify-center gap-2 rounded-full bg-white px-4 py-3.5 text-[14px] font-semibold text-[#4f3ef0] shadow-soft transition hover:bg-[#faf9fd] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-55"
                              >
                                <Gavel className="h-4 w-4" /> Contrarian override
                              </button>
                            </div>

                            {overrideOpen && (
                              <Card>
                                <div className="flex items-center justify-between gap-2">
                                  <h4 className="text-[14px] font-semibold text-fg">
                                    Contrarian override
                                  </h4>
                                  <span className="text-[11px] text-mute">
                                    {overrideReason.trim().length}/12 min chars
                                  </span>
                                </div>
                                <textarea
                                  value={overrideReason}
                                  onChange={(e) => setOverrideReason(e.target.value)}
                                  rows={3}
                                  maxLength={600}
                                  disabled={busy !== null}
                                  placeholder="Why are you overriding the blocked rules? This is stored with every failed rule in the Proof Ledger."
                                  className="mt-2.5 w-full resize-none rounded-[18px] bg-[#f7f6fb] px-3.5 py-3 text-[13px] leading-relaxed text-fg outline-none placeholder:text-mute focus:bg-[#f3f1fa]"
                                />
                                <p className="mt-2 text-[11.5px] leading-snug text-mute">
                                  Logged as a contrarian override with all{" "}
                                  {gate.blockers.length} failed rule
                                  {gate.blockers.length === 1 ? "" : "s"} attached.
                                </p>
                                <div className="mt-3 flex flex-wrap gap-2">
                                  <button
                                    type="button"
                                    onClick={() => submit("arm", "override")}
                                    disabled={
                                      busy !== null || overrideReason.trim().length < 12
                                    }
                                    className="inline-flex items-center gap-2 rounded-full bg-[#5b48f5] px-4 py-2.5 text-[13px] font-semibold text-white shadow-hero transition hover:bg-[#4d3ce6] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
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
                                    className="rounded-full px-3.5 py-2.5 text-[13px] font-medium text-mute transition hover:text-fg"
                                  >
                                    Cancel
                                  </button>
                                </div>
                              </Card>
                            )}
                          </>
                        )}

                        {feedback && (
                          <div
                            className={cx(
                              "rounded-[18px] px-3.5 py-3 text-[12.5px] leading-relaxed",
                              feedback.tone === "ok"
                                ? "bg-[#0fa875]/[0.09] text-[#0a7a57]"
                                : "bg-[#ef4468]/[0.08] text-[#b8324f]",
                            )}
                          >
                            {feedback.text}
                            {feedback.href && (
                              <>
                                {" "}
                                <Link
                                  href={feedback.href}
                                  className="font-semibold text-[#4f3ef0] underline underline-offset-2"
                                >
                                  {feedback.hrefLabel ?? "Open"} →
                                </Link>
                              </>
                            )}
                          </div>
                        )}

                        <p className="px-2 text-center text-[11px] leading-snug text-mute">
                          Paper ticket only — no orders, no custody. Arming snapshots the thesis,
                          backers, wrong-if and policy; Sync live re-reads Centaur.
                        </p>
                      </div>
                    </>
                  )}
                </div>
              )}

              {/* Provenance */}
              <div className="mt-5 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[10.5px] text-mute">
                <span>Centaur API v2</span>
                {requestIds.thesisDetail && (
                  <span title={requestIds.thesisDetail}>
                    req {requestIds.thesisDetail.slice(0, 8)}…
                  </span>
                )}
                <span>snapshot {fmtUtcDateTime(bundle.generatedAt)}</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function BackerList({
  rows,
  showTopDivider = false,
}: {
  rows: InspectBundle["backers"];
  showTopDivider?: boolean;
}) {
  return (
    <ul className={cx("mt-2", showTopDivider && "divide-y divide-line border-t border-line")}>
      {rows.map((b, i) => {
        const tone = tickerTone(b.traderName || String(b.traderId));
        const url = safeUrl(b.profileUrl);
        return (
          <li
            key={b.traderId}
            className={cx(
              "flex items-center gap-3 py-2.5",
              i > 0 && !showTopDivider && "border-t border-line",
            )}
          >
            <span
              className={cx(
                "flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[11px] font-bold",
                tone.bg,
                tone.text,
              )}
            >
              {avatarInitials(b.traderName)}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span className="truncate text-[13.5px] font-medium text-fg">{b.traderName}</span>
                {url && (
                  <a
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Open ${b.traderName} profile`}
                    className="text-mute transition hover:text-[#4f3ef0]"
                  >
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
              <div className="mt-0.5 truncate text-[11.5px] text-mute">
                {b.handle ? `@${b.handle}` : `trader #${b.traderId}`} · wt {b.weight.toFixed(1)}
              </div>
            </div>
            <div className="flex shrink-0 flex-col items-end gap-1">
              <span className="text-[11.5px] text-mute">
                {b.winRate30d !== null && b.scored30d ? (
                  <>
                    <b className="font-display text-[13px] font-bold text-fg">
                      {b.winRate30d.toFixed(1)}%
                    </b>{" "}
                    · {b.scored30d}
                  </>
                ) : (
                  "no record"
                )}
              </span>
              {b.holding ? (
                <span className="rounded-full bg-[#0fa875]/[0.11] px-2 py-0.5 text-[10px] font-semibold leading-none text-[#0a9468]">
                  Holds {b.holding.direction}
                </span>
              ) : (
                <span className="rounded-full bg-[#17151f]/[0.05] px-2 py-0.5 text-[10px] font-medium leading-none text-mute">
                  No position
                </span>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
