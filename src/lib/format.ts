// Shared formatting helpers. Deterministic output (fixed locale + UTC) so server and
// client renders match.

export function isNum(n: unknown): n is number {
  return typeof n === "number" && Number.isFinite(n);
}

export function signed(n: number | null | undefined, digits = 2): string {
  if (!isNum(n)) return "—";
  const v = n.toFixed(digits);
  return n > 0 ? `+${v}` : v;
}

export function fmtPct(n: number | null | undefined, digits = 2): string {
  if (!isNum(n)) return "—";
  return `${signed(n, digits)}%`;
}

export function fmtPercentPlain(n: number | null | undefined, digits = 1): string {
  if (!isNum(n)) return "—";
  return `${n.toFixed(digits)}%`;
}

export function fmtMoney(n: number | null | undefined): string {
  if (!isNum(n)) return "—";
  const abs = Math.abs(n);
  if (abs >= 1000) {
    return `$${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }
  if (abs >= 1) {
    return `$${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 4 })}`;
  }
  return `$${Number(n.toPrecision(4))}`;
}

export function fmtCompact(n: number | null | undefined): string {
  if (!isNum(n)) return "—";
  return new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(n);
}

const dtfDateTime = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: "UTC",
});

const dtfDate = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

const dtfTime = new Intl.DateTimeFormat("en-US", {
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: "UTC",
});

export function fmtUtcDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return `${dtfDateTime.format(d)} UTC`;
}

export function fmtUtcDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return dtfDate.format(d);
}

export function fmtUtcTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return `${dtfTime.format(d)} UTC`;
}

export function truncate(text: string | null | undefined, max = 72): string {
  if (!text) return "";
  const t = text.trim();
  return t.length > max ? `${t.slice(0, max - 1)}…` : t;
}

export function sideUpper(side: string | null | undefined): "LONG" | "SHORT" {
  return side === "short" ? "SHORT" : "LONG";
}

export function safeUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const u = new URL(url);
    if (u.protocol === "https:" || u.protocol === "http:") return u.toString();
  } catch {
    /* ignore */
  }
  return null;
}
