import type { ReactNode } from "react";
import type {
  AssetSignals,
  KillSwitchStatus,
  LedgerActionType,
  LedgerVerdict,
  MarketRegime,
  RuleEvaluation,
} from "@/lib/types";
import { fmtPct, signed, truncate } from "@/lib/format";

export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true" fill="none">
      <path
        d="M5 5.5 14.2 16 5 26.5"
        stroke="currentColor"
        strokeWidth="3.2"
        strokeLinecap="square"
      />
      <path
        d="M27 5.5 17.8 16 27 26.5"
        stroke="currentColor"
        strokeWidth="3.2"
        strokeLinecap="square"
      />
      <rect x="14.4" y="12.6" width="3.2" height="6.8" rx="0.6" fill="currentColor" />
    </svg>
  );
}

export function MonoLabel({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cx(
        "font-mono text-[10px] font-medium uppercase tracking-[0.18em] text-mute",
        className,
      )}
    >
      {children}
    </span>
  );
}

export const REGIME_TONE: Record<
  MarketRegime,
  { badge: string; bar: string; dot: string; text: string; panel: string; border: string }
> = {
  EXIT_LIQUIDITY_TRAP: {
    badge: "border-trap/35 bg-trap/10 text-[#ff93a2]",
    bar: "bg-trap",
    dot: "bg-trap",
    text: "text-[#ff8296]",
    panel: "bg-trap/[0.06]",
    border: "border-trap/35",
  },
  STEALTH_ALPHA: {
    badge: "border-alpha/35 bg-alpha/10 text-[#7aeec3]",
    bar: "bg-alpha",
    dot: "bg-alpha",
    text: "text-alpha",
    panel: "bg-alpha/[0.06]",
    border: "border-alpha/35",
  },
  CROWDED_MOMENTUM: {
    badge: "border-warn/35 bg-warn/10 text-[#f8cf7c]",
    bar: "bg-warn",
    dot: "bg-warn",
    text: "text-warn",
    panel: "bg-warn/[0.06]",
    border: "border-warn/35",
  },
  NEUTRAL_DISCOVERY: {
    badge: "border-line2 bg-white/[0.04] text-dim",
    bar: "bg-slate-500",
    dot: "bg-slate-400",
    text: "text-dim",
    panel: "bg-white/[0.03]",
    border: "border-line2",
  },
};

const REGIME_SHORT: Record<MarketRegime, string> = {
  EXIT_LIQUIDITY_TRAP: "Exit-Liquidity Trap",
  STEALTH_ALPHA: "Stealth Alpha",
  CROWDED_MOMENTUM: "Crowded Momentum",
  NEUTRAL_DISCOVERY: "Neutral Discovery",
};

export function RegimeBadge({
  regime,
  short = false,
  className,
}: {
  regime: MarketRegime;
  short?: boolean;
  className?: string;
}) {
  const tone = REGIME_TONE[regime];
  const label = REGIME_SHORT[regime];
  return (
    <span
      className={cx(
        "inline-flex shrink-0 items-center gap-1.5 rounded-md border px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.08em]",
        tone.badge,
        className,
      )}
    >
      <span className={cx("h-1.5 w-1.5 rounded-full", tone.dot)} />
      {short && regime === "EXIT_LIQUIDITY_TRAP"
        ? "Trap"
        : short && regime === "NEUTRAL_DISCOVERY"
          ? "Neutral"
          : short && regime === "CROWDED_MOMENTUM"
            ? "Momentum"
            : label}
    </span>
  );
}

export function SidePill({
  side,
  className,
}: {
  side: string | null | undefined;
  className?: string;
}) {
  const s = (side ?? "").toLowerCase();
  if (s === "long") {
    return (
      <span
        className={cx(
          "inline-flex items-center rounded-md border border-alpha/35 bg-alpha/10 px-1.5 py-0.5 font-mono text-[10px] font-bold tracking-[0.08em] text-alpha",
          className,
        )}
      >
        LONG
      </span>
    );
  }
  if (s === "short") {
    return (
      <span
        className={cx(
          "inline-flex items-center rounded-md border border-trap/35 bg-trap/10 px-1.5 py-0.5 font-mono text-[10px] font-bold tracking-[0.08em] text-[#ff8296]",
          className,
        )}
      >
        SHORT
      </span>
    );
  }
  return (
    <span
      className={cx(
        "inline-flex items-center rounded-md border border-line2 bg-white/[0.04] px-1.5 py-0.5 font-mono text-[10px] font-bold tracking-[0.08em] text-dim",
        className,
      )}
    >
      {s === "both" ? "BOTH" : "TECH"}
    </span>
  );
}

const STATUS_TONE: Record<KillSwitchStatus, string> = {
  ARMED: "border-alpha/35 bg-alpha/10 text-alpha",
  WARNING: "border-warn/35 bg-warn/10 text-warn",
  KILL_SWITCH_TRIGGERED: "border-trap/45 bg-trap/15 text-[#ff8a9b]",
  CLOSED: "border-line2 bg-white/[0.04] text-mute",
};

const STATUS_LABEL: Record<KillSwitchStatus, string> = {
  ARMED: "ARMED",
  WARNING: "WARNING",
  KILL_SWITCH_TRIGGERED: "KILL-SWITCH FIRED",
  CLOSED: "CLOSED",
};

export function TicketStatusBadge({ status }: { status: KillSwitchStatus }) {
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.1em]",
        STATUS_TONE[status],
      )}
    >
      {status === "KILL_SWITCH_TRIGGERED" && (
        <span className="relative flex h-1.5 w-1.5">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-trap opacity-70" />
          <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-trap" />
        </span>
      )}
      {STATUS_LABEL[status]}
    </span>
  );
}

const ACTION_TONE: Record<LedgerActionType, string> = {
  TRAP_BLOCKED: "border-trap/35 bg-trap/10 text-[#ff8a9b]",
  TICKET_APPROVED: "border-alpha/35 bg-alpha/10 text-alpha",
  CONTRARIAN_OVERRIDE: "border-warn/35 bg-warn/10 text-warn",
  KILL_SWITCH_FIRED: "border-trap/45 bg-trap/15 text-[#ff8a9b]",
  TICKET_CLOSED: "border-line2 bg-white/[0.04] text-dim",
};

const ACTION_LABEL: Record<LedgerActionType, string> = {
  TRAP_BLOCKED: "TRAP BLOCKED",
  TICKET_APPROVED: "TICKET APPROVED",
  CONTRARIAN_OVERRIDE: "CONTRARIAN OVERRIDE",
  KILL_SWITCH_FIRED: "KILL-SWITCH FIRED",
  TICKET_CLOSED: "TICKET CLOSED",
};

export function ActionBadge({ actionType }: { actionType: LedgerActionType }) {
  return (
    <span
      className={cx(
        "inline-flex shrink-0 items-center rounded-md border px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.08em]",
        ACTION_TONE[actionType],
      )}
    >
      {ACTION_LABEL[actionType]}
    </span>
  );
}

const VERDICT_TONE: Record<LedgerVerdict, string> = {
  APPROVED: "border-alpha/30 bg-alpha/[0.07] text-alpha",
  BLOCKED: "border-trap/30 bg-trap/[0.07] text-[#ff8a9b]",
  TRIGGERED: "border-trap/40 bg-trap/10 text-[#ff8a9b]",
  CLOSED: "border-line2 bg-white/[0.04] text-dim",
};

export function VerdictBadge({ verdict }: { verdict: LedgerVerdict }) {
  return (
    <span
      className={cx(
        "inline-flex shrink-0 items-center rounded-md border px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.08em]",
        VERDICT_TONE[verdict],
      )}
    >
      {verdict}
    </span>
  );
}

export function signalChips(signals: AssetSignals): string[] {
  const chips: string[] = [];
  const { crowdFade: cf, smartMoney: sm, earlyOpportunity: eo, specialistIdea: si, trending: tr } =
    signals;
  if (cf) {
    chips.push(`Crowd ${cf.direction} · net ${signed(cf.net, 0)} · ${cf.traderCount} traders`);
  }
  if (sm) {
    if (sm.smart.direction !== sm.crowd.direction) {
      chips.push(
        `Leaders ${sm.smart.direction} ${sm.smart.longs}L/${sm.smart.shorts}S vs crowd ${sm.crowd.direction} ${sm.crowd.longs}L/${sm.crowd.shorts}S · gap ${sm.gap.toFixed(2)}`,
      );
    } else {
      chips.push(`Leaders + crowd ${sm.smart.direction} · gap ${sm.gap.toFixed(2)}`);
    }
  }
  if (eo) {
    chips.push(`Early ${eo.direction} · ${fmtPct(eo.movementPercent, 1)} move · ${eo.traderCount} traders`);
  }
  if (si) {
    chips.push(
      `Specialists ${si.direction} · ${si.specialists.length} (${si.specialists
        .map((s) => `${s.winRatePercent.toFixed(0)}%/${s.evaluatedCount}`)
        .join(", ")})`,
    );
  }
  if (tr) {
    chips.push(`Trending ${tr.direction} · ${tr.countBefore}→${tr.traderCount} · Δ ${signed(tr.delta, 0)}`);
  }
  return chips;
}

export function Meter({
  value,
  max,
  tone = "alpha",
  className,
}: {
  value: number;
  max: number;
  tone?: "alpha" | "warn" | "trap" | "brand";
  className?: string;
}) {
  const pct = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
  const bar =
    tone === "trap"
      ? "bg-trap"
      : tone === "warn"
        ? "bg-warn"
        : tone === "brand"
          ? "bg-brand"
          : "bg-alpha";
  return (
    <div className={cx("h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]", className)}>
      <div
        className={cx("h-full rounded-full transition-[width] duration-500", bar)}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

export function ExternalA({
  href,
  children,
  className,
}: {
  href: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={cx(
        "inline-flex items-center gap-1 text-info underline decoration-info/30 underline-offset-2 transition hover:decoration-info",
        className,
      )}
    >
      {children}
    </a>
  );
}

export function ruleShortLabel(rule: RuleEvaluation): string {
  return truncate(rule.label, 60);
}
