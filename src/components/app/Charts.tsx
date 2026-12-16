"use client";

import { useId } from "react";
import type { ChartCandle, ChartTf } from "@/lib/market-types";
import { cx } from "@/components/ui";

export function fmtPrice(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return "—";
  if (Math.abs(value) >= 1000) {
    return `$${value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }
  if (Math.abs(value) >= 1) return `$${value.toFixed(2)}`;
  return `$${value.toPrecision(3)}`;
}

export function fmtSignedPct(value: number | null | undefined, digits = 2): string {
  if (value == null || !Number.isFinite(value)) return "—";
  return `${value > 0 ? "+" : ""}${value.toFixed(digits)}%`;
}

export function toneClass(value: number | null | undefined): string {
  if (value == null) return "text-mute";
  return value >= 0 ? "text-[#0a8f68]" : "text-[#d23c50]";
}

/* ------------------------------- Sparkline ------------------------------- */

export function Sparkline({
  values,
  className,
  width = 86,
  height = 28,
}: {
  values: number[];
  className?: string;
  width?: number;
  height?: number;
}) {
  if (!values || values.length < 2) {
    return <div className={cx("h-[28px] w-[86px]", className)} aria-hidden />;
  }
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const pts = values.map((v, i) => {
    const x = (i / (values.length - 1)) * (width - 2) + 1;
    const y = height - 3 - ((v - min) / span) * (height - 6);
    return [x, y] as const;
  });
  const d = pts.map(([x, y], i) => `${i === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
  const up = values[values.length - 1] >= values[0];
  const color = up ? "#0a8f68" : "#d23c50";
  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className={cx("shrink-0 overflow-visible", className)}
      aria-hidden
    >
      <path d={d} fill="none" stroke={color} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={pts[pts.length - 1][0]} cy={pts[pts.length - 1][1]} r="2" fill={color} />
    </svg>
  );
}

/* ------------------------------- Area chart ------------------------------ */

export function MarketAreaChart({
  candles,
  height = 210,
  prevClose,
}: {
  candles: ChartCandle[];
  height?: number;
  prevClose?: number | null;
}) {
  const gid = useId().replace(/:/g, "");
  if (!candles || candles.length < 2) {
    return (
      <div
        className="flex items-center justify-center rounded-[18px] bg-panel2 text-[12px] text-mute"
        style={{ height }}
      >
        Waiting for live market candles…
      </div>
    );
  }
  const closes = candles.map((c) => c.c);
  const first = closes[0];
  const last = closes[closes.length - 1];
  const up = last >= (prevClose ?? first);
  const color = up ? "#0a8f68" : "#d23c50";
  const W = 720;
  const H = 240;
  const padX = 2;
  const padTop = 14;
  const padBottom = 12;
  const min = Math.min(...closes);
  const max = Math.max(...closes);
  const span = max - min || 1;
  const xFor = (i: number) => padX + (i / (candles.length - 1)) * (W - padX * 2);
  const yFor = (v: number) => padTop + (1 - (v - min) / span) * (H - padTop - padBottom);
  const line = closes
    .map((c, i) => `${i === 0 ? "M" : "L"}${xFor(i).toFixed(1)} ${yFor(c).toFixed(1)}`)
    .join(" ");
  const area = `${line} L${xFor(closes.length - 1).toFixed(1)} ${H} L${xFor(0).toFixed(1)} ${H} Z`;
  const lastX = xFor(closes.length - 1);
  const lastY = yFor(last);

  return (
    <div className="relative w-full" style={{ height }}>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="none"
        className="absolute inset-0 h-full w-full overflow-visible"
        aria-hidden
      >
        <defs>
          <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.22" />
            <stop offset="100%" stopColor={color} stopOpacity="0" />
          </linearGradient>
        </defs>
        {[0.25, 0.5, 0.75].map((f) => (
          <line
            key={f}
            x1="0"
            x2={W}
            y1={H * f}
            y2={H * f}
            stroke="currentColor"
            className="text-line"
            strokeDasharray="2 6"
            strokeWidth="1"
            vectorEffect="non-scaling-stroke"
          />
        ))}
        <path d={area} fill={`url(#${gid})`} />
        <path
          d={line}
          fill="none"
          stroke={color}
          strokeWidth="2.2"
          strokeLinejoin="round"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
        />
        <line
          x1="0"
          x2={W}
          y1={lastY}
          y2={lastY}
          stroke={color}
          strokeOpacity="0.4"
          strokeDasharray="3 5"
          strokeWidth="1"
          vectorEffect="non-scaling-stroke"
        />
        <circle cx={lastX} cy={lastY} r="4" fill={color} stroke="#fff" strokeWidth="2" />
      </svg>
      <span className="pointer-events-none absolute right-2 top-1 rounded-full border border-line bg-white/90 px-2 py-0.5 font-mono text-[10px] font-semibold text-fg shadow-sm">
        {fmtPrice(last)}
      </span>
      <span className="pointer-events-none absolute bottom-2 left-2 font-mono text-[9.5px] text-mute">
        low {fmtPrice(min)}
      </span>
      <span className="pointer-events-none absolute bottom-2 right-2 font-mono text-[9.5px] text-mute">
        high {fmtPrice(max)}
      </span>
    </div>
  );
}

/* ------------------------------ Candle chart ----------------------------- */

function tfTimeLabel(t: number, tf: ChartTf): string {
  const d = new Date(t);
  if (Number.isNaN(d.getTime())) return "";
  const tz = "UTC";
  if (tf === "1D") {
    return new Intl.DateTimeFormat("en-US", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: tz }).format(d);
  }
  if (tf === "1W") {
    return new Intl.DateTimeFormat("en-US", { weekday: "short", hour: "2-digit", hourCycle: "h23", timeZone: tz }).format(d);
  }
  if (tf === "1Y") {
    return new Intl.DateTimeFormat("en-US", { month: "short", year: "2-digit", timeZone: tz }).format(d);
  }
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: tz }).format(d);
}

export function CandleChart({
  candles,
  tf,
  refEntry,
  refLabel = "avg entry",
  height = 280,
}: {
  candles: ChartCandle[];
  tf: ChartTf;
  refEntry?: number | null;
  refLabel?: string;
  height?: number;
}) {
  if (!candles || candles.length === 0) {
    return (
      <div
        className="flex items-center justify-center rounded-[18px] bg-panel2 text-[12px] text-mute"
        style={{ height }}
      >
        No candles returned for this market.
      </div>
    );
  }
  const W = 800;
  const H = 280;
  const priceTop = 10;
  const priceBottom = 206; // leave room for volume bars
  const volTop = 220;
  const volBottom = 270;
  const padX = 2;
  const lows = candles.map((c) => c.l);
  const highs = candles.map((c) => c.h);
  let min = Math.min(...lows);
  let max = Math.max(...highs);
  if (refEntry != null && refEntry > 0) {
    // keep the Centaur average-entry line in frame when it is close to the market
    const mid = (min + max) / 2;
    const half = (max - min) / 2 || mid * 0.1;
    if (refEntry >= min - half && refEntry <= max + half) {
      min = Math.min(min, refEntry);
      max = Math.max(max, refEntry);
    }
  }
  const padRange = (max - min || Math.max(max * 0.02, 0.0001)) * 0.06;
  min -= padRange;
  max += padRange;
  const span = max - min || 1;
  const n = candles.length;
  const step = (W - padX * 2) / n;
  const bodyW = Math.max(1.6, Math.min(14, step * 0.64));
  const xFor = (i: number) => padX + step * i + step / 2;
  const yFor = (v: number) => priceTop + (1 - (v - min) / span) * (priceBottom - priceTop);
  const maxVol = Math.max(1, ...candles.map((c) => c.v));
  const refY = refEntry != null && refEntry > 0 && refEntry >= min && refEntry <= max ? yFor(refEntry) : null;
  const lastClose = candles[n - 1].c;

  const tickIdx = [0, Math.floor((n - 1) / 3), Math.floor(((n - 1) * 2) / 3), n - 1];
  const ticks = Array.from(new Set(tickIdx));

  return (
    <div className="w-full select-none">
      <div className="flex" style={{ height }}>
        <div className="relative min-w-0 flex-1">
          <svg
            viewBox={`0 0 ${W} ${H}`}
            preserveAspectRatio="none"
            className="absolute inset-0 h-full w-full"
            aria-hidden
          >
            {[0.25, 0.5, 0.75].map((f) => (
              <line
                key={f}
                x1="0"
                x2={W}
                y1={priceTop + (priceBottom - priceTop) * f}
                y2={priceTop + (priceBottom - priceTop) * f}
                stroke="currentColor"
                className="text-line"
                strokeDasharray="2 6"
                strokeWidth="1"
                vectorEffect="non-scaling-stroke"
              />
            ))}
            {refY != null && (
              <>
                <line
                  x1="0"
                  x2={W}
                  y1={refY}
                  y2={refY}
                  stroke="#5b48f5"
                  strokeWidth="1.3"
                  strokeDasharray="5 4"
                  vectorEffect="non-scaling-stroke"
                />
              </>
            )}
            {candles.map((c, i) => {
              const up = c.c >= c.o;
              const color = up ? "#0a8f68" : "#d23c50";
              const x = xFor(i);
              const yO = yFor(c.o);
              const yC = yFor(c.c);
              const top = Math.min(yO, yC);
              const bodyH = Math.max(1.2, Math.abs(yC - yO));
              const vh = c.v > 0 ? (c.v / maxVol) * (volBottom - volTop) : 0;
              return (
                <g key={`${c.t}-${i}`}>
                  <line
                    x1={x}
                    x2={x}
                    y1={yFor(c.h)}
                    y2={yFor(c.l)}
                    stroke={color}
                    strokeWidth="1.1"
                    vectorEffect="non-scaling-stroke"
                  />
                  <rect
                    x={x - bodyW / 2}
                    y={top}
                    width={bodyW}
                    height={bodyH}
                    fill={color}
                    rx="0.8"
                  />
                  {vh > 0 && (
                    <rect
                      x={x - bodyW / 2}
                      y={volBottom - vh}
                      width={bodyW}
                      height={vh}
                      fill={color}
                      opacity="0.22"
                    />
                  )}
                </g>
              );
            })}
            {/* last price line */}
            <line
              x1="0"
              x2={W}
              y1={yFor(lastClose)}
              y2={yFor(lastClose)}
              stroke={lastClose >= candles[0].o ? "#0a8f68" : "#d23c50"}
              strokeOpacity="0.45"
              strokeDasharray="2 4"
              strokeWidth="1"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
          {refY != null && (
            <span
              className="pointer-events-none absolute left-1 -translate-y-full rounded-full border border-[#b9aff0] bg-white/95 px-2 py-0.5 font-mono text-[9px] font-semibold text-[#5b48f5]"
              style={{ top: `${(refY / H) * 100}%` }}
            >
              {refLabel} {fmtPrice(refEntry)}
            </span>
          )}
          {/* right-edge live markers kept in HTML so text is never stretched */}
          <div
            className="pointer-events-none absolute right-1 -translate-y-1/2 rounded-full px-2 py-0.5 font-mono text-[9.5px] font-semibold text-white shadow-sm"
            style={{
              top: `${(yFor(lastClose) / H) * 100}%`,
              background: lastClose >= candles[0].o ? "#0a8f68" : "#d23c50",
            }}
          >
            {fmtPrice(lastClose)}
          </div>
        </div>
        {/* Price axis */}
        <div className="relative w-[58px] shrink-0" style={{ height }}>
          {[0, 0.5, 1].map((f) => (
            <span
              key={f}
              className="absolute right-0 font-mono text-[9.5px] text-mute"
              style={{
                top: `${((priceTop + (priceBottom - priceTop) * f) / H) * 100}%`,
                transform: "translateY(-50%)",
              }}
            >
              {fmtPrice(max - span * f)}
            </span>
          ))}
          <span className="absolute bottom-[2%] right-0 font-mono text-[8.5px] uppercase tracking-[0.06em] text-mute/70">
            vol
          </span>
        </div>
      </div>
      <div className="mt-1 flex justify-between pl-1 pr-[62px] font-mono text-[9.5px] text-mute">
        {ticks.map((i) => (
          <span key={i}>{tfTimeLabel(candles[i].t, tf)}</span>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------- Theme bars ------------------------------ */

export function ThemeBarSpark({ bars }: { bars: number[] }) {
  if (!bars || bars.length === 0) {
    return <div className="h-5 w-[86px] rounded bg-panel2" aria-hidden />;
  }
  const shown = bars.slice(0, 24);
  const maxAbs = Math.max(0.4, ...shown.map((b) => Math.abs(b)));
  return (
    <div className="flex h-5 w-[86px] shrink-0 items-center justify-end gap-[1.5px]" aria-hidden>
      {shown.map((b, i) => {
        const h = Math.max(2, (Math.abs(b) / maxAbs) * 18);
        return (
          <span
            key={i}
            className={cx("w-[2.5px] rounded-full", b >= 0 ? "bg-[#0a8f68]/80" : "bg-[#d23c50]/80")}
            style={{ height: `${h}px` }}
          />
        );
      })}
    </div>
  );
}
