"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Check, X } from "lucide-react";
import type { MarketRegime } from "@/lib/types";
import { cx } from "@/components/ui";

/* ------------------------------- ticker tile ------------------------------ */

const TILE_TONES = [
  "from-[#2b2317] to-[#17130d] text-[#f2c97d] border-[#3a2f1f]",
  "from-[#172522] to-[#0f1614] text-[#7fe0b4] border-[#233a32]",
  "from-[#1e1c2b] to-[#12111a] text-[#b9a9ff] border-[#2d2a44]",
  "from-[#2a1c1d] to-[#171011] text-[#ff9c96] border-[#402827]",
  "from-[#1b222c] to-[#10141a] text-[#8fb6ff] border-[#2a3444]",
];

export function toneForSymbol(symbol: string): string {
  let sum = 0;
  for (let i = 0; i < symbol.length; i++) sum += symbol.charCodeAt(i);
  return TILE_TONES[sum % TILE_TONES.length];
}

export function TickerAvatar({
  symbol,
  size = "md",
  className,
}: {
  symbol: string;
  size?: "xs" | "sm" | "md" | "lg";
  className?: string;
}) {
  const label = symbol.length > 4 && !symbol.includes("-") ? symbol.slice(0, 4) : symbol;
  const dims =
    size === "xs"
      ? "h-7 w-7 rounded-[9px] text-[8.5px]"
      : size === "sm"
        ? "h-9 w-9 rounded-[12px] text-[10px]"
        : size === "lg"
          ? "h-14 w-14 rounded-[18px] text-[13px]"
          : "h-11 w-11 rounded-[14px] text-[11px]";
  return (
    <span
      aria-hidden
      className={cx(
        "inline-flex shrink-0 items-center justify-center border bg-gradient-to-br font-mono font-bold tracking-tight",
        toneForSymbol(symbol.toUpperCase()),
        dims,
        className,
      )}
    >
      {label.toUpperCase()}
    </span>
  );
}

/* --------------------------------- tags ---------------------------------- */

const REGIME_TONE: Record<MarketRegime, { label: string; cls: string; dot: string }> = {
  EXIT_LIQUIDITY_TRAP: {
    label: "Exit-liquidity trap",
    cls: "border-[#4a2a2a] bg-[#2a1718] text-[#ff9c96]",
    dot: "bg-[#ff8b85]",
  },
  STEALTH_ALPHA: {
    label: "Stealth alpha",
    cls: "border-[#254237] bg-[#12241e] text-[#83deb7]",
    dot: "bg-[#6fd6a7]",
  },
  CROWDED_MOMENTUM: {
    label: "Crowded momentum",
    cls: "border-[#493a22] bg-[#261d12] text-[#f0c074]",
    dot: "bg-[#efb863]",
  },
  NEUTRAL_DISCOVERY: {
    label: "Neutral discovery",
    cls: "border-[#2b3448] bg-[#161c28] text-[#9bbcff]",
    dot: "bg-[#8bb0ff]",
  },
};

export function RegimeTag({
  regime,
  short = false,
  className,
}: {
  regime: MarketRegime;
  short?: boolean;
  className?: string;
}) {
  const tone = REGIME_TONE[regime];
  const labels: Record<MarketRegime, string> = {
    EXIT_LIQUIDITY_TRAP: "Trap",
    STEALTH_ALPHA: "Stealth alpha",
    CROWDED_MOMENTUM: "Momentum",
    NEUTRAL_DISCOVERY: "Neutral",
  };
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[10px] font-medium uppercase leading-none tracking-[0.08em]",
        tone.cls,
        className,
      )}
    >
      <span className={cx("h-1.5 w-1.5 rounded-full", tone.dot)} />
      {short ? labels[regime] : tone.label}
    </span>
  );
}

export function SideChip({ side, className }: { side: string | null | undefined; className?: string }) {
  const s = (side ?? "").toLowerCase();
  const isShort = s === "short";
  const isLong = s === "long";
  return (
    <span
      className={cx(
        "inline-flex items-center rounded-full border px-2 py-0.5 font-mono text-[9.5px] font-semibold uppercase leading-none tracking-[0.1em]",
        isLong && "border-[#254237] bg-[#12241e] text-[#83deb7]",
        isShort && "border-[#4a2a2a] bg-[#2a1718] text-[#ff9c96]",
        !isLong && !isShort && "border-line bg-panel2 text-mute",
        className,
      )}
    >
      {isShort ? "Short" : isLong ? "Long" : s || "—"}
    </span>
  );
}

export function Pill({
  children,
  active = false,
  onClick,
  className,
  title,
}: {
  children: ReactNode;
  active?: boolean;
  onClick?: () => void;
  className?: string;
  title?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      aria-pressed={onClick ? active : undefined}
      className={cx(
        "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-2 text-[12.5px] font-medium leading-none transition active:scale-[0.97]",
        active
          ? "border-[#f2ede3] bg-[#f2ede3] text-[#111112]"
          : "border-line bg-panel text-dim hover:border-line2 hover:text-fg",
        !onClick && "cursor-default",
        className,
      )}
    >
      {children}
    </button>
  );
}

/* --------------------------------- avatar -------------------------------- */

export function Avatar({
  src,
  name,
  size = 36,
  className,
}: {
  src?: string | null;
  name: string;
  size?: number;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  const initials = name.trim().slice(0, 2).toUpperCase() || "CX";
  return (
    <span
      className={cx(
        "inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-line2 bg-panel2 font-display text-[12px] font-semibold text-[#f2c97d]",
        className,
      )}
      style={{ width: size, height: size }}
    >
      {src && !failed ? (
        // Public Centaur/X avatar URLs are rendered directly; no image proxy needed.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt=""
          width={size}
          height={size}
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover"
          onError={() => setFailed(true)}
        />
      ) : (
        initials
      )}
    </span>
  );
}

export function XGlyph({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24h-6.657l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231 5.451-6.231Zm-1.161 17.52h1.833L7.084 4.126H5.117L17.083 19.77Z" />
    </svg>
  );
}

/* -------------------------------- segments ------------------------------- */

export function SegTabs<T extends string>({
  items,
  value,
  onChange,
  className,
}: {
  items: { key: T; label: string; count?: number }[];
  value: T;
  onChange: (key: T) => void;
  className?: string;
}) {
  return (
    <div
      className={cx(
        "no-scrollbar flex gap-1 overflow-x-auto rounded-full border border-line bg-panel p-1",
        className,
      )}
      role="tablist"
    >
      {items.map((item) => (
        <button
          key={item.key}
          type="button"
          role="tab"
          aria-selected={value === item.key}
          onClick={() => onChange(item.key)}
          className={cx(
            "inline-flex flex-1 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-4 py-2 text-[12.5px] font-medium leading-none transition",
            value === item.key
              ? "bg-[#f2ede3] text-[#111112]"
              : "text-mute hover:text-fg",
          )}
        >
          {item.label}
          {typeof item.count === "number" && (
            <span
              className={cx(
                "font-mono text-[10px]",
                value === item.key ? "text-[#111112]/55" : "text-mute/70",
              )}
            >
              {item.count}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}

export function UnderlineTabs<T extends string>({
  items,
  value,
  onChange,
  className,
}: {
  items: { key: T; label: string; count?: number }[];
  value: T;
  onChange: (key: T) => void;
  className?: string;
}) {
  return (
    <div className={cx("no-scrollbar flex gap-6 overflow-x-auto border-b border-line", className)} role="tablist">
      {items.map((item) => {
        const active = item.key === value;
        return (
          <button
            key={item.key}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(item.key)}
            className={cx(
              "relative shrink-0 whitespace-nowrap pb-3 text-[13.5px] font-medium transition",
              active ? "text-fg" : "text-mute hover:text-fg",
            )}
          >
            {item.label}
            {typeof item.count === "number" && (
              <span className="ml-1.5 font-mono text-[10.5px] text-mute">{item.count}</span>
            )}
            {active && (
              <span className="absolute inset-x-0 -bottom-px h-[1.5px] rounded-full bg-[#f2ede3]" />
            )}
          </button>
        );
      })}
    </div>
  );
}

/* ---------------------------------- sheet -------------------------------- */

export function Sheet({
  open,
  onClose,
  title,
  subtitle,
  children,
  width = "max-w-[560px]",
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  subtitle?: ReactNode;
  children: ReactNode;
  width?: string;
  footer?: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center sm:items-center sm:p-6"
      role="dialog"
      aria-modal="true"
    >
      <button
        type="button"
        aria-label="Close"
        onClick={onClose}
        className="animate-fade absolute inset-0 cursor-default bg-black/70 backdrop-blur-[3px]"
      />
      <div
        className={cx(
          "animate-sheet-in relative z-10 flex max-h-[91vh] w-full flex-col overflow-hidden rounded-t-[30px] border border-line bg-[#121213] shadow-[0_-20px_80px_rgba(0,0,0,0.6)] sm:max-h-[86vh] sm:rounded-[28px]",
          width,
        )}
      >
        <div className="mx-auto mt-2.5 h-1.5 w-10 shrink-0 rounded-full bg-line2 sm:hidden" />
        {(title || subtitle) && (
          <div className="flex shrink-0 items-start gap-3 px-5 pb-3 pt-3 sm:px-6 sm:pt-5">
            <div className="min-w-0 flex-1">
              {title && (
                <h2 className="font-display text-[20px] font-semibold leading-tight tracking-tight text-fg">
                  {title}
                </h2>
              )}
              {subtitle && (
                <p className="mt-1 text-[12.5px] leading-relaxed text-mute">{subtitle}</p>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-line bg-panel2 text-dim transition hover:text-fg active:scale-95"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}
        <div className="scroll-thin min-h-0 flex-1 overflow-y-auto px-5 pb-6 sm:px-6">{children}</div>
        {footer && (
          <div className="shrink-0 border-t border-line bg-[#101011] px-5 py-4 sm:px-6">{footer}</div>
        )}
      </div>
    </div>
  );
}

/* -------------------------------- misc UI -------------------------------- */

export function CheckRow({
  done,
  label,
  hint,
  action,
}: {
  done: boolean;
  label: string;
  hint: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex items-center gap-3 py-2.5">
      <span
        className={cx(
          "flex h-6 w-6 shrink-0 items-center justify-center rounded-full border",
          done
            ? "border-[#6fd6a7]/40 bg-[#6fd6a7]/15 text-[#83deb7]"
            : "border-line2 bg-panel2 text-transparent",
        )}
      >
        <Check className="h-3.5 w-3.5" strokeWidth={2.5} />
      </span>
      <span className="min-w-0 flex-1">
        <span
          className={cx(
            "block text-[13.5px] font-medium leading-tight",
            done ? "text-mute line-through decoration-mute/40" : "text-fg",
          )}
        >
          {label}
        </span>
        <span className="mt-0.5 block truncate text-[11.5px] text-mute">{hint}</span>
      </span>
      {!done && action}
    </div>
  );
}

export function MonoTag({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span
      className={cx(
        "font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-mute",
        className,
      )}
    >
      {children}
    </span>
  );
}

export function SkeletonBlock({ className }: { className?: string }) {
  return <div className={cx("animate-pulse rounded-[20px] border border-line bg-panel", className)} />;
}

export function InlineError({ message }: { message: string }) {
  return (
    <div className="rounded-[16px] border border-[#4a2a2a] bg-[#2a1718] px-3.5 py-3 text-[12.5px] leading-relaxed text-[#ff9c96]">
      {message}
    </div>
  );
}
