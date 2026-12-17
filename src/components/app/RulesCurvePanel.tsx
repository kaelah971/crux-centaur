"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, RefreshCw, TrendingUp } from "lucide-react";
import { cx } from "@/components/ui";
import { MonoTag } from "./primitives";
import { fmtMoney, fmtPct, isNum } from "@/lib/format";
import type { RulesCurveData } from "@/lib/types";

const STATUS_TEXT: Record<string, string> = {
  ARMED: "Tracking",
  WARNING: "Review",
  KILL_SWITCH_TRIGGERED: "Exit triggered",
  CLOSED: "Closed",
};

function tone(n: number | null | undefined): string {
  if (!isNum(n)) return "text-mute";
  if (n > 0.005) return "text-[#0a8f68]";
  if (n < -0.005) return "text-[#d23c50]";
  return "text-dim";
}

function fmtDay(key: string): string {
  const ms = Date.parse(`${key}T00:00:00.000Z`);
  if (!Number.isFinite(ms)) return key;
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" }).format(new Date(ms));
}

function EquityChart({
  dates,
  crux,
  btc,
}: {
  dates: string[];
  crux: number[];
  btc: (number | null)[];
}) {
  const W = 760;
  const H = 232;
  const padL = 10;
  const padR = 10;
  const padT = 18;
  const padB = 30;
  const n = dates.length;
  const all = [...crux, ...btc.filter((v): v is number => typeof v === "number" && Number.isFinite(v))];
  let min = Math.min(...all);
  let max = Math.max(...all);
  if (!Number.isFinite(min) || !Number.isFinite(max)) {
    min = 0;
    max = 1;
  }
  const span = max - min || 1;
  min -= span * 0.2;
  max += span * 0.16;
  const innerW = W - padL - padR;
  const innerH = H - padT - padB;
  const x = (i: number) => padL + (n <= 1 ? innerW / 2 : (i / (n - 1)) * innerW);
  const y = (v: number) => padT + (1 - (v - min) / (max - min)) * innerH;

  const cruxPts = crux.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  const btcIdx: number[] = [];
  btc.forEach((v, i) => {
    if (typeof v === "number" && Number.isFinite(v)) btcIdx.push(i);
  });
  const btcPts = btcIdx.map((i) => `${x(i).toFixed(1)},${y(btc[i] as number).toFixed(1)}`).join(" ");
  const areaPath =
    `M ${x(0).toFixed(1)} ${y(crux[0]).toFixed(1)} ` +
    crux.map((v, i) => `L ${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(" ") +
    ` L ${x(n - 1).toFixed(1)} ${(H - padB).toFixed(1)} L ${x(0).toFixed(1)} ${(H - padB).toFixed(1)} Z`;
  const lastCrux = crux[n - 1];
  const btcLastI = btcIdx.length > 0 ? btcIdx[btcIdx.length - 1] : -1;

  const xLabels: { i: number; anchor: "start" | "middle" | "end" }[] = [{ i: 0, anchor: "start" }, { i: n - 1, anchor: "end" }];
  if (n >= 6) xLabels.push({ i: Math.floor((n - 1) / 2), anchor: "middle" });

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="CRUX paper curve versus BTC">
      <defs>
        <linearGradient id="cruxCurveArea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#5b48f5" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#5b48f5" stopOpacity="0" />
        </linearGradient>
      </defs>
      {1000 >= min && 1000 <= max ? (
        <line
          x1={padL}
          x2={W - padR}
          y1={y(1000)}
          y2={y(1000)}
          stroke="#cfc8ec"
          strokeWidth="1"
          strokeDasharray="2 5"
        />
      ) : null}
      <path d={areaPath} fill="url(#cruxCurveArea)" />
      {btcPts ? (
        <polyline
          points={btcPts}
          fill="none"
          stroke="#a9a3c4"
          strokeWidth="2"
          strokeDasharray="5 5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ) : null}
      <polyline
        points={cruxPts}
        fill="none"
        stroke="#5b48f5"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {btcLastI >= 0 ? (
        <circle cx={x(btcLastI)} cy={y(btc[btcLastI] as number)} r="4" fill="#a9a3c4" stroke="#ffffff" strokeWidth="2" />
      ) : null}
      <circle cx={x(n - 1)} cy={y(lastCrux)} r="5" fill="#5b48f5" stroke="#ffffff" strokeWidth="2" />
      {xLabels.map((l, k) => (
        <text
          key={k}
          x={x(l.i)}
          y={H - 8}
          textAnchor={l.anchor}
          fontSize="10"
          fontFamily="ui-monospace, monospace"
          fill="#8d87a8"
        >
          {fmtDay(dates[l.i])}
        </text>
      ))}
    </svg>
  );
}

export function RulesCurvePanel() {
  const [data, setData] = useState<RulesCurveData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/rules-curve", { cache: "no-store" });
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error?.message ?? `Request failed (HTTP ${res.status}).`);
      setData(json as RulesCurveData);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not build the rules curve.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const kick = window.setTimeout(() => {
      void load();
    }, 0);
    return () => window.clearTimeout(kick);
  }, [load]);

  const s = data?.summary ?? null;
  const tiles = s && data?.hasCurve
    ? [
        {
          label: "CRUX paper curve",
          value: s.cruxEnd != null ? fmtMoney(s.cruxEnd) : "—",
          hint: `${s.cruxReturnPct != null ? fmtPct(s.cruxReturnPct, 2) : "—"} from $1,000 · since ${s.windowStart ? fmtDay(s.windowStart) : "start"}`,
          tone: tone(s.cruxReturnPct),
          badge: s.cruxReturnPct != null ? fmtPct(s.cruxReturnPct, 2) : null,
        },
        {
          label: "BTC same window",
          value: s.btcEnd != null ? fmtMoney(s.btcEnd) : "—",
          hint: s.btcReturnPct != null ? `buy & hold from ${s.windowStart ? fmtDay(s.windowStart) : "start"}` : "benchmark unavailable",
          tone: tone(s.btcReturnPct),
          badge: s.btcReturnPct != null ? fmtPct(s.btcReturnPct, 2) : null,
        },
        {
          label: "Edge vs BTC",
          value: s.edgePct != null ? `${s.edgePct > 0 ? "+" : ""}${s.edgePct.toFixed(2)} pp` : "—",
          hint: "simple difference, paper, no fees",
          tone: tone(s.edgePct),
          badge: null,
        },
        {
          label: "Max drawdown",
          value: s.cruxMaxDDPct != null ? `${s.cruxMaxDDPct.toFixed(1)}%` : "—",
          hint: s.btcMaxDDPct != null ? `BTC over same window ${s.btcMaxDDPct.toFixed(1)}%` : "peak-to-trough of the curve",
          tone: s.cruxMaxDDPct != null && s.cruxMaxDDPct < -5 ? "text-[#bd7704]" : "text-fg",
          badge: null,
        },
      ]
    : [];

  return (
    <section className="overflow-hidden rounded-[28px] border border-line bg-panel shadow-soft">
      <div className="flex flex-wrap items-start justify-between gap-3 px-4 pt-4 sm:px-5">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <MonoTag>CRUX Rules Curve · paper, live</MonoTag>
            <span className="rounded-full border border-[#d9d3f5] bg-[#f0edff] px-2 py-0.5 font-mono text-[8.5px] font-semibold uppercase tracking-[0.08em] text-[#5b48f5]">
              equity curve, not a static 30D snapshot
            </span>
          </div>
          <h2 className="mt-1.5 font-display text-[21px] font-semibold tracking-[-0.015em] text-fg sm:text-[24px]">
            What $1,000 following your rules looks like
          </h2>
          <p className="mt-1 max-w-2xl text-[12.5px] leading-relaxed text-mute">
            Starts on the day of your first rule-approved paper position. Open positions are marked to
            live Hyperliquid / Yahoo prices, closed positions exit at their close snapshot,
            equal-weight across whatever is open that day. BTC is the benchmark — no orders, no
            custody.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setLoading(true);
            void load();
          }}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-3.5 py-2 text-[12px] font-medium text-fg transition hover:border-line2 disabled:opacity-60"
        >
          <RefreshCw className={cx("h-3.5 w-3.5", loading && "animate-spin")} /> Refresh
        </button>
      </div>

      {error && (
        <div className="mx-4 mt-4 rounded-[18px] bg-[#fff1f2] px-3.5 py-3 text-[12.5px] text-[#b8324f] sm:mx-5">
          {error}
        </div>
      )}

      {loading && !data && (
        <div className="space-y-3 p-4 sm:p-5">
          <div className="h-[232px] animate-pulse rounded-[20px] bg-panel2" />
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-[96px] animate-pulse rounded-[22px] bg-panel2" />
            ))}
          </div>
        </div>
      )}

      {data && !data.hasCurve && (
        <div className="p-4 sm:p-5">
          <div className="flex flex-wrap items-center gap-3 rounded-[22px] border border-dashed border-[#cfc8f2] bg-[linear-gradient(140deg,#f7f5ff_0%,#ffffff_70%)] px-4 py-4">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#d9d3f5] bg-white text-[#5b48f5]">
              <TrendingUp className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="font-display text-[15.5px] font-semibold tracking-tight text-fg">
                Your curve starts with your first approved paper position
              </div>
              <p className="mt-0.5 text-[12px] leading-relaxed text-mute">
                Track a thesis that passes your rules — the curve marks it from your entry price and
                adds each new approved position from then on.
              </p>
            </div>
            <Link
              href="/theses"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#5b48f5] px-4 py-2 text-[12.5px] font-semibold text-white transition hover:bg-[#4a38e0]"
            >
              Find a trade <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          {s && (s.overridesExcluded > 0 || s.duplicatesCollapsed > 0) && (
            <p className="mt-2.5 px-1 text-[11.5px] leading-relaxed text-mute">
              {s.overridesExcluded > 0
                ? `${s.overridesExcluded} override position${s.overridesExcluded === 1 ? "" : "s"} excluded — the rules curve only follows positions approved by your gate.`
                : ""}
              {s.overridesExcluded > 0 && s.duplicatesCollapsed > 0 ? " " : ""}
              {s.duplicatesCollapsed > 0
                ? `${s.duplicatesCollapsed} duplicate position${s.duplicatesCollapsed === 1 ? "" : "s"} collapsed to the first entry.`
                : ""}
            </p>
          )}
        </div>
      )}

      {data?.hasCurve && s && (
        <div className="p-4 sm:p-5">
          {/* Legend with live end values */}
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <div className="flex items-center gap-2">
              <span className="h-[3px] w-6 rounded-full bg-[#5b48f5]" />
              <span className="text-[12.5px] font-semibold text-fg">CRUX rules curve</span>
              <span className={cx("font-display text-[15px] font-bold tracking-tight", tone(s.cruxReturnPct))}>
                {s.cruxReturnPct != null ? fmtPct(s.cruxReturnPct, 2) : "—"}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="h-0 w-6 border-t-2 border-dashed border-[#a9a3c4]" />
              <span className="text-[12.5px] font-medium text-mute">BTC</span>
              <span className={cx("font-display text-[14px] font-bold tracking-tight", tone(s.btcReturnPct))}>
                {s.btcReturnPct != null ? fmtPct(s.btcReturnPct, 2) : "—"}
              </span>
            </div>
            <span className="ml-auto font-mono text-[9.5px] uppercase tracking-[0.08em] text-mute">
              {s.days} day{s.days === 1 ? "" : "s"} · {s.ticketsIncluded} position{s.ticketsIncluded === 1 ? "" : "s"}
            </span>
          </div>

          <div className="mt-3 rounded-[20px] border border-line bg-white px-1.5 pb-1 pt-2 sm:px-3">
            <EquityChart dates={data.dates} crux={data.crux} btc={data.btc} />
          </div>

          {/* Stats */}
          <div className="mt-3.5 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {tiles.map((t, i) => (
              <div
                key={t.label}
                className={cx(
                  "rounded-[22px] border border-line bg-white px-4 py-3.5",
                  i === 0 && "border-[#d3ccf5] bg-[linear-gradient(150deg,#f3f0ff_0%,#ffffff_80%)]",
                )}
              >
                <div className="text-[11.5px] font-medium text-mute">{t.label}</div>
                <div className={cx("mt-1.5 font-display text-[23px] font-bold leading-none tracking-tight", t.tone)}>
                  {t.value}
                </div>
                <div className="mt-2 text-[10.5px] leading-snug text-mute">{t.hint}</div>
              </div>
            ))}
          </div>

          {/* Positions in the curve */}
          {data.positions.length > 0 && (
            <div className="mt-3.5 flex flex-wrap items-center gap-2">
              <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-mute">
                In the curve
              </span>
              {data.positions.slice(0, 8).map((p) => (
                <Link
                  key={p.ticketId}
                  href={`/trade?asset=${p.assetId}&thesis=${p.thesisId}`}
                  title={`${p.direction} ${p.symbol} · ${STATUS_TEXT[p.status]} · entry ${fmtMoney(p.entryPrice)} (${p.entrySource ?? "entry"}) → ${p.currentPrice != null ? fmtMoney(p.currentPrice) : "—"}`}
                  className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-3 py-1.5 text-[11.5px] font-semibold text-fg transition hover:border-line2"
                >
                  {p.symbol}
                  <span className={cx("font-mono text-[11px]", tone(p.returnPct))}>
                    {p.returnPct != null ? fmtPct(p.returnPct, 1) : "—"}
                  </span>
                </Link>
              ))}
            </div>
          )}

          <p className="mt-3.5 rounded-[18px] border border-line bg-[#faf9ff] px-4 py-3 text-[11px] leading-relaxed text-mute">
            Method: paper simulation starting at $1,000 on your first approved position · equal-weight
            daily across positions open that day (rebalanced daily, no fees or slippage) · closed
            positions exit at their stored close snapshot; open positions mark to live Hyperliquid /
            Yahoo prices · BTC uses Hyperliquid daily closes + live price from the same start day ·{" "}
            {s.openIncluded} open and {s.closedIncluded} closed position
            {s.closedIncluded === 1 ? "" : "s"} included
            {s.overridesExcluded > 0
              ? ` · ${s.overridesExcluded} override position${s.overridesExcluded === 1 ? "" : "s"} excluded`
              : ""}
            {s.duplicatesCollapsed > 0
              ? ` · ${s.duplicatesCollapsed} duplicate position${s.duplicatesCollapsed === 1 ? "" : "s"} collapsed to the first entry`
              : ""}
            . It is a live paper track record, not a promise — it grows as you track, sync and close
            positions.
            {data.degraded.length > 0 ? ` Notes: ${data.degraded.slice(0, 2).join(" ")}` : ""}
          </p>
        </div>
      )}
    </section>
  );
}
