import type { ReactNode } from "react";
import type {
  KillSwitchStatus,
  LedgerActionType,
  MarketRegime,
  Side,
  Side as SideType,
} from "@/lib/types";

export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}

/* ------------------------------------------------------------------ */
/* Brand + shared (landing page uses LogoMark / MonoLabel / cx)        */
/* ------------------------------------------------------------------ */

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

/* ------------------------------------------------------------------ */
/* Light iOS design tokens (used inside .crux-app)                     */
/* ------------------------------------------------------------------ */

export const REGIMES: Record<
  MarketRegime,
  {
    label: string;
    short: string;
    pill: string;
    tile: string;
    dot: string;
    text: string;
  }
> = {
  EXIT_LIQUIDITY_TRAP: {
    label: "Exit-Liquidity Trap",
    short: "Trap",
    pill: "bg-[#ef4468]/[0.1] text-[#dc2f55]",
    tile: "bg-[#ef4468]/[0.1] text-[#dc2f55]",
    dot: "bg-[#ef4468]",
    text: "text-[#dc2f55]",
  },
  STEALTH_ALPHA: {
    label: "Stealth Alpha",
    short: "Stealth",
    pill: "bg-[#0fa875]/[0.11] text-[#0a9468]",
    tile: "bg-[#0fa875]/[0.11] text-[#0a9468]",
    dot: "bg-[#0fa875]",
    text: "text-[#0a9468]",
  },
  CROWDED_MOMENTUM: {
    label: "Crowded Momentum",
    short: "Momentum",
    pill: "bg-[#dd8b05]/[0.13] text-[#bd7704]",
    tile: "bg-[#dd8b05]/[0.13] text-[#bd7704]",
    dot: "bg-[#dd8b05]",
    text: "text-[#bd7704]",
  },
  NEUTRAL_DISCOVERY: {
    label: "Neutral Discovery",
    short: "Neutral",
    pill: "bg-[#5b48f5]/[0.09] text-[#4f3ef0]",
    tile: "bg-[#5b48f5]/[0.09] text-[#4f3ef0]",
    dot: "bg-[#5b48f5]",
    text: "text-[#4f3ef0]",
  },
};

export function RegimePill({
  regime,
  short = false,
  className,
}: {
  regime: MarketRegime;
  short?: boolean;
  className?: string;
}) {
  const r = REGIMES[regime];
  return (
    <span
      className={cx(
        "inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold leading-none",
        r.pill,
        className,
      )}
    >
      <span className={cx("h-1.5 w-1.5 rounded-full", r.dot)} />
      {short ? r.short : r.label}
    </span>
  );
}

export function SideBadge({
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
          "inline-flex items-center rounded-full bg-[#0fa875]/[0.11] px-2 py-0.5 text-[10.5px] font-bold leading-none tracking-wide text-[#0a9468]",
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
          "inline-flex items-center rounded-full bg-[#ef4468]/[0.1] px-2 py-0.5 text-[10.5px] font-bold leading-none tracking-wide text-[#dc2f55]",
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
        "inline-flex items-center rounded-full bg-[#17151f]/[0.06] px-2 py-0.5 text-[10.5px] font-bold leading-none tracking-wide text-[#5e5b71]",
        className,
      )}
    >
      {s === "both" ? "BOTH" : "TECH"}
    </span>
  );
}

const STATUS_STYLE: Record<KillSwitchStatus, { label: string; pill: string; dot: string }> = {
  ARMED: { label: "Armed", pill: "bg-[#0fa875]/[0.11] text-[#0a9468]", dot: "bg-[#0fa875]" },
  WARNING: { label: "Warning", pill: "bg-[#dd8b05]/[0.13] text-[#bd7704]", dot: "bg-[#dd8b05]" },
  KILL_SWITCH_TRIGGERED: {
    label: "Kill-switch fired",
    pill: "bg-[#ef4468]/[0.11] text-[#dc2f55]",
    dot: "bg-[#ef4468]",
  },
  CLOSED: { label: "Closed", pill: "bg-[#17151f]/[0.06] text-[#5e5b71]", dot: "bg-[#918ea4]" },
};

export function StatusPill({ status }: { status: KillSwitchStatus }) {
  const s = STATUS_STYLE[status];
  return (
    <span
      className={cx(
        "inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold leading-none",
        s.pill,
      )}
    >
      {status === "KILL_SWITCH_TRIGGERED" ? (
        <span className="relative flex h-1.5 w-1.5">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#ef4468] opacity-70" />
          <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-[#ef4468]" />
        </span>
      ) : (
        <span className={cx("h-1.5 w-1.5 rounded-full", s.dot)} />
      )}
      {s.label}
    </span>
  );
}

export const ACTION_LABEL: Record<LedgerActionType, string> = {
  TRAP_BLOCKED: "Trap blocked",
  TICKET_APPROVED: "Ticket approved",
  CONTRARIAN_OVERRIDE: "Contrarian override",
  KILL_SWITCH_FIRED: "Kill-switch fired",
  TICKET_CLOSED: "Ticket closed",
};

export const ACTION_STYLE: Record<LedgerActionType, { pill: string; tile: string }> = {
  TRAP_BLOCKED: { pill: "bg-[#ef4468]/[0.1] text-[#dc2f55]", tile: "bg-[#ef4468]/[0.1] text-[#dc2f55]" },
  TICKET_APPROVED: { pill: "bg-[#0fa875]/[0.11] text-[#0a9468]", tile: "bg-[#0fa875]/[0.11] text-[#0a9468]" },
  CONTRARIAN_OVERRIDE: { pill: "bg-[#dd8b05]/[0.13] text-[#bd7704]", tile: "bg-[#dd8b05]/[0.13] text-[#bd7704]" },
  KILL_SWITCH_FIRED: { pill: "bg-[#ef4468]/[0.11] text-[#dc2f55]", tile: "bg-[#ef4468]/[0.11] text-[#dc2f55]" },
  TICKET_CLOSED: { pill: "bg-[#17151f]/[0.06] text-[#5e5b71]", tile: "bg-[#17151f]/[0.06] text-[#5e5b71]" },
};

const TICKER_TONES: { bg: string; text: string }[] = [
  { bg: "bg-[#5b48f5]/[0.1]", text: "text-[#4f3ef0]" },
  { bg: "bg-[#3b82f6]/[0.11]", text: "text-[#2563eb]" },
  { bg: "bg-[#0fa875]/[0.11]", text: "text-[#0a9468]" },
  { bg: "bg-[#ef4468]/[0.1]", text: "text-[#dc2f55]" },
  { bg: "bg-[#dd8b05]/[0.13]", text: "text-[#bd7704]" },
  { bg: "bg-[#8b5cf6]/[0.11]", text: "text-[#7c3aed]" },
  { bg: "bg-[#06a4c4]/[0.11]", text: "text-[#0787a3]" },
  { bg: "bg-[#e0559a]/[0.11]", text: "text-[#c73d82]" },
];

function hashString(input: string): number {
  let h = 0;
  for (let i = 0; i < input.length; i += 1) h = (h * 31 + input.charCodeAt(i)) >>> 0;
  return h;
}

export function tickerTone(symbol: string): { bg: string; text: string } {
  return TICKER_TONES[hashString(symbol || "?") % TICKER_TONES.length];
}

/** Rounded-square ticker chip, like the app-icon tiles in iOS finance apps. */
export function TickerTile({
  symbol,
  tone,
  size = "md",
  className,
}: {
  symbol: string;
  tone?: { bg: string; text: string };
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const t = tone ?? tickerTone(symbol);
  const dims =
    size === "lg"
      ? "h-12 w-12 rounded-[18px] text-[13px]"
      : size === "sm"
        ? "h-9 w-9 rounded-[13px] text-[10px]"
        : "h-11 w-11 rounded-[16px] text-[12px]";
  const label = (symbol || "—").slice(0, 4).toUpperCase();
  return (
    <span
      className={cx(
        "flex shrink-0 items-center justify-center font-display font-bold tracking-tight",
        dims,
        t.bg,
        t.text,
        className,
      )}
    >
      {label}
    </span>
  );
}

export function avatarInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function ProgressBar({
  value,
  max,
  tone = "violet",
  className,
}: {
  value: number;
  max: number;
  tone?: "violet" | "alpha" | "trap" | "warn";
  className?: string;
}) {
  const pct = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
  const bar =
    tone === "trap"
      ? "bg-[#ef4468]"
      : tone === "warn"
        ? "bg-[#dd8b05]"
        : tone === "alpha"
          ? "bg-[#0fa875]"
          : "bg-[#5b48f5]";
  return (
    <div className={cx("h-2 w-full overflow-hidden rounded-full bg-[#efedf6]", className)}>
      <div
        className={cx("h-full rounded-full transition-[width] duration-500", bar)}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

export function segButton(active: boolean): string {
  return cx(
    "inline-flex items-center justify-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12.5px] font-medium transition active:scale-[0.97]",
    active
      ? "bg-white text-[#17151f] shadow-[0_2px_8px_rgba(23,21,31,0.1)]"
      : "text-[#5e5b71] hover:text-[#17151f]",
  );
}

export function filterPill(active: boolean): string {
  return cx(
    "inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2 text-[12.5px] font-medium transition active:scale-[0.97]",
    active
      ? "bg-[#17151f] text-white shadow-[0_6px_16px_-6px_rgba(23,21,31,0.5)]"
      : "bg-white text-[#5e5b71] hover:text-[#17151f]",
  );
}

export type { Side, SideType };
