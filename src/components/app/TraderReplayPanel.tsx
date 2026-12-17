"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, Loader2, Play, Plus, RefreshCw, Search, TrendingUp, Users, X } from "lucide-react";
import { SideBadge, cx } from "@/components/ui";
import { MonoTag } from "./primitives";
import { fmtPrice } from "./Charts";
import { fmtCompact, fmtMoney, fmtPct, signed } from "@/lib/format";
import { searchTraders } from "@/lib/trader-catalog";
import type {
  TrackedTraderCatalog,
  TrackedTraderEntry,
  TraderReplayCall,
  TraderReplayData,
  TraderReplayPoint,
} from "@/lib/types";

const HOLD_OPTIONS = [
  { value: 1, label: "1D" },
  { value: 7, label: "7D" },
  { value: 30, label: "30D" },
];
const STOP_OPTIONS = [
  { value: 0, label: "Off" },
  { value: 5, label: "-5%" },
  { value: 10, label: "-10%" },
  { value: 15, label: "-15%" },
];
const SIZE_OPTIONS = [
  { value: 10, label: "10%" },
  { value: 25, label: "25%" },
  { value: 50, label: "50%" },
  { value: 100, label: "100%" },
];

const MAX_TRADERS = 4;
const DEFAULT_TRADERS = ["KillaXBT", "aleabitoreddit"];
const BROWSE_RESULT_LIMIT = 80;

function traderMeta(trader: TrackedTraderEntry): string {
  if (typeof trader.calls === "number") {
    return `${trader.calls.toLocaleString("en-US")} call${trader.calls === 1 ? "" : "s"}`;
  }
  if (typeof trader.audienceCount === "number") return `${fmtCompact(trader.audienceCount)} followers`;
  return "tracked";
}

function tone(n: number | null | undefined): string {
  if (typeof n !== "number" || !Number.isFinite(n)) return "text-mute";
  if (n > 0.005) return "text-[#0a8f68]";
  if (n < -0.005) return "text-[#d23c50]";
  return "text-dim";
}

function fmtDayKey(key: string): string {
  const ms = Date.parse(`${key}T00:00:00.000Z`);
  if (!Number.isFinite(ms)) return key;
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" }).format(
    new Date(ms),
  );
}

function fmtShortDate(iso: string | null): string {
  if (!iso) return "open";
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return "—";
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" }).format(
    new Date(ms),
  );
}

function fmtSignedMoney(n: number): string {
  if (!Number.isFinite(n)) return "—";
  if (Math.abs(n) < 0.005) return "$0";
  return `${n > 0 ? "+" : "−"}${fmtMoney(Math.abs(n))}`;
}

function ReplayChart({
  points,
  startCapital,
}: {
  points: TraderReplayPoint[];
  startCapital: number;
}) {
  const W = 760;
  const H = 236;
  const padL = 10;
  const padR = 10;
  const padT = 18;
  const padB = 30;
  const n = points.length;
  const equity = points.map((p) => p.equity);
  const btc = points.map((p) => p.btc);
  const btcValues = btc.filter((v): v is number => typeof v === "number" && Number.isFinite(v));
  const all = [startCapital, ...equity, ...btcValues];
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

  const pts = points.map((p, i) => `${x(i).toFixed(1)},${y(p.equity).toFixed(1)}`).join(" ");
  const btcIdx: number[] = [];
  btc.forEach((v, i) => {
    if (typeof v === "number" && Number.isFinite(v)) btcIdx.push(i);
  });
  const btcPts = btcIdx.map((i) => `${x(i).toFixed(1)},${y(btc[i] as number).toFixed(1)}`).join(" ");
  const areaPath =
    n > 1
      ? `M ${x(0).toFixed(1)} ${y(equity[0]).toFixed(1)} ` +
        points.map((p, i) => `L ${x(i).toFixed(1)} ${y(p.equity).toFixed(1)}`).join(" ") +
        ` L ${x(n - 1).toFixed(1)} ${(H - padB).toFixed(1)} L ${x(0).toFixed(1)} ${(H - padB).toFixed(1)} Z`
      : "";
  const lastIdx = Math.max(n - 1, 0);
  const btcLastIdx = btcIdx.length > 0 ? btcIdx[btcIdx.length - 1] : -1;

  const labels: { i: number; anchor: "start" | "middle" | "end" }[] = [];
  if (n === 1) {
    labels.push({ i: 0, anchor: "middle" });
  } else if (n > 1) {
    labels.push({ i: 0, anchor: "start" }, { i: n - 1, anchor: "end" });
    if (n >= 6) labels.push({ i: Math.floor((n - 1) / 2), anchor: "middle" });
  }

  if (n === 0) return null;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Trader replay paper equity curve versus BTC">
      <defs>
        <linearGradient id="replayEquityArea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#5b48f5" stopOpacity="0.24" />
          <stop offset="100%" stopColor="#5b48f5" stopOpacity="0" />
        </linearGradient>
      </defs>
      {startCapital >= min && startCapital <= max ? (
        <line
          x1={padL}
          x2={W - padR}
          y1={y(startCapital)}
          y2={y(startCapital)}
          stroke="#cfc8ec"
          strokeWidth="1"
          strokeDasharray="2 5"
        />
      ) : null}
      {areaPath ? <path d={areaPath} fill="url(#replayEquityArea)" /> : null}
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
      {n > 1 ? (
        <polyline
          points={pts}
          fill="none"
          stroke="#5b48f5"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ) : null}
      {btcLastIdx >= 0 ? (
        <circle
          cx={x(btcLastIdx)}
          cy={y(btc[btcLastIdx] as number)}
          r="4"
          fill="#a9a3c4"
          stroke="#ffffff"
          strokeWidth="2"
        />
      ) : null}
      <circle cx={x(lastIdx)} cy={y(equity[lastIdx])} r="5" fill="#5b48f5" stroke="#ffffff" strokeWidth="2" />
      {labels.map((l, k) => (
        <text
          key={k}
          x={x(l.i)}
          y={H - 8}
          textAnchor={l.anchor}
          fontSize="10"
          fontFamily="ui-monospace, monospace"
          fill="#8d87a8"
        >
          {fmtDayKey(points[l.i].date)}
        </text>
      ))}
    </svg>
  );
}

function Segmented({
  label,
  value,
  options,
  onChange,
  disabled,
}: {
  label: string;
  value: number;
  options: { value: number; label: string }[];
  onChange: (value: number) => void;
  disabled?: boolean;
}) {
  return (
    <div className="min-w-0">
      <div className="font-mono text-[9px] font-semibold uppercase tracking-[0.12em] text-mute">
        {label}
      </div>
      <div className="mt-1.5 flex rounded-full bg-[#efedf6] p-1">
        {options.map((option) => {
          const active = option.value === value;
          return (
            <button
              key={option.value}
              type="button"
              aria-pressed={active}
              disabled={disabled}
              onClick={() => onChange(option.value)}
              className={cx(
                "flex-1 whitespace-nowrap rounded-full px-2.5 py-1.5 text-[12px] transition active:scale-[0.98] disabled:opacity-60",
                active
                  ? "bg-white font-semibold text-fg shadow-[0_2px_8px_rgba(23,21,31,0.1)]"
                  : "font-medium text-[#6f6c84] hover:text-fg",
              )}
            >
              {option.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function CallRow({ call }: { call: TraderReplayCall }) {
  const statusLabel = call.status === "stop" ? "Stopped" : call.status === "open" ? "Open mark" : "Hold exit";
  const statusCls =
    call.status === "stop"
      ? "border-[#f1c9cd] bg-[#fff5f5] text-[#d23c50]"
      : call.status === "open"
        ? "border-[#d9d3f5] bg-[#f3f0ff] text-[#4f3ef0]"
        : "border-[#bfe7d6] bg-[#eefbf5] text-[#0a7a57]";
  return (
    <div className="flex items-center gap-3 rounded-[18px] border border-line bg-white px-3.5 py-3">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-display text-[13.5px] font-bold tracking-tight text-fg">{call.symbol}</span>
          <SideBadge side={call.direction} />
          <span className="inline-flex items-center gap-1 font-mono text-[9.5px] text-mute">
            <Users className="h-2.5 w-2.5" /> @{call.traderHandle}
          </span>
          <span className={cx("rounded-full border px-2 py-0.5 font-mono text-[8.5px] font-semibold uppercase leading-none tracking-[0.06em]", statusCls)}>
            {statusLabel}
          </span>
        </div>
        <div className="mt-1 truncate text-[12px] font-medium text-dim">{call.assetName}</div>
        <div className="mt-1 font-mono text-[10px] text-mute">
          {fmtShortDate(call.openAt)} entry {fmtPrice(call.entryPrice)} → {fmtShortDate(call.exitAt)}{" "}
          {fmtPrice(call.exitPrice)}
        </div>
      </div>
      <div className="shrink-0 text-right">
        <div className={cx("font-display text-[19px] font-bold leading-none tracking-tight", tone(call.returnPct))}>
          {fmtPct(call.returnPct, 2)}
        </div>
        <div className={cx("mt-1 font-mono text-[9.5px] font-medium", tone(call.pnlDollar))}>
          {fmtSignedMoney(call.pnlDollar)}
        </div>
      </div>
    </div>
  );
}

function replayKey(traders: string[], holdDays: number, stopLossPct: number, sizePct: number): string {
  return `${traders.join(",")}|${holdDays}|${stopLossPct}|${sizePct}`;
}

export function TraderReplayPanel({ standalone = false }: { standalone?: boolean }) {
  const Heading = standalone ? "h1" : "h2";
  const [traders, setTraders] = useState<string[]>(DEFAULT_TRADERS);
  const [holdDays, setHoldDays] = useState(7);
  const [stopLossPct, setStopLossPct] = useState(10);
  const [sizePct, setSizePct] = useState(25);
  const [data, setData] = useState<TraderReplayData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [appliedKey, setAppliedKey] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [catalog, setCatalog] = useState<TrackedTraderCatalog | null>(null);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState(false);
  const [query, setQuery] = useState("");
  const [browsing, setBrowsing] = useState(false);

  const currentKey = replayKey(traders, holdDays, stopLossPct, sizePct);

  const run = useCallback(async (handles: string[], hold: number, sl: number, size: number) => {
    if (handles.length === 0) return;
    setLoading(true);
    setError(null);
    const key = replayKey(handles, hold, sl, size);
    try {
      const qs = new URLSearchParams({
        traders: handles.join(","),
        hold: String(hold),
        sl: String(sl),
        size: String(size),
      });
      const res = await fetch(`/api/trader-replay?${qs.toString()}`, { cache: "no-store" });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(json?.error?.message ?? `Request failed (HTTP ${res.status}).`);
      }
      setData(json as TraderReplayData);
      setAppliedKey(key);
      setShowAll(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not build the trader replay.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const kick = window.setTimeout(() => {
      void run(DEFAULT_TRADERS, 7, 10, 25);
    }, 0);
    return () => window.clearTimeout(kick);
  }, [run]);

  useEffect(() => {
    const ctrl = new AbortController();
    fetch("/api/traders?limit=500", { cache: "no-store", signal: ctrl.signal })
      .then(async (res) => {
        const json = await res.json().catch(() => null);
        if (!res.ok || !json) throw new Error("catalog failed");
        setCatalog(json as TrackedTraderCatalog);
        setCatalogError(false);
      })
      .catch((err: unknown) => {
        if ((err as { name?: string })?.name === "AbortError") return;
        setCatalogError(true);
      })
      .finally(() => {
        if (!ctrl.signal.aborted) setCatalogLoading(false);
      });
    return () => ctrl.abort();
  }, []);

  const allTraders = useMemo(() => catalog?.traders ?? [], [catalog]);
  const featured = catalog?.featured ?? [];
  const catalogTotal = catalog?.total ?? 0;
  const matchedTraders = useMemo(
    () => (query.trim() ? searchTraders(allTraders, query) : allTraders),
    [allTraders, query],
  );
  const listOpen = browsing || query.trim().length > 0;
  const visibleTraders = matchedTraders.slice(0, BROWSE_RESULT_LIMIT);
  const selectedEntries = useMemo(() => {
    const byHandle = new Map(allTraders.map((t) => [t.handle.toLowerCase(), t]));
    return traders.map(
      (handle) =>
        byHandle.get(handle.toLowerCase()) ?? {
          traderId: 0,
          handle,
          name: handle,
          audienceCount: null,
          profileUrl: null,
          rank: null,
          calls: null,
        },
    );
  }, [allTraders, traders]);

  function isPicked(handle: string): boolean {
    return traders.some((t) => t.toLowerCase() === handle.toLowerCase());
  }

  function toggleTrader(handle: string) {
    setTraders((prev) => {
      const exists = prev.some((h) => h.toLowerCase() === handle.toLowerCase());
      if (exists) {
        return prev.length === 1 ? prev : prev.filter((h) => h.toLowerCase() !== handle.toLowerCase());
      }
      if (prev.length >= MAX_TRADERS) return prev;
      return [...prev, handle];
    });
  }

  const dirty = appliedKey !== currentKey;
  const summary = data?.summary ?? null;
  const calls = data?.calls ?? [];
  const visibleCalls = showAll ? calls : calls.slice(0, 8);

  const tiles = useMemo(() => {
    if (!data || !summary) return [];
    return [
      {
        label: "End value",
        value: fmtMoney(summary.endEquity),
        hint: `from ${fmtMoney(data.params.startCapital)} · ${fmtMoney(data.params.sizeDollar)} per call`,
        tone: tone(summary.totalReturnPct),
      },
      {
        label: "Total return",
        value: fmtPct(summary.totalReturnPct, 2),
        hint: `${summary.closedTrades} closed · ${summary.openCalls} open`,
        tone: tone(summary.totalReturnPct),
      },
      {
        label: "Edge vs BTC",
        value: summary.edgePct != null ? `${signed(summary.edgePct, 2)} pp` : "—",
        hint: `BTC ${summary.btcReturnPct != null ? fmtPct(summary.btcReturnPct, 2) : "—"} same window`,
        tone: tone(summary.edgePct),
      },
      {
        label: "Max drawdown",
        value: `${summary.maxDrawdownPct.toFixed(1)}%`,
        hint: "peak-to-trough of the replay",
        tone: summary.maxDrawdownPct < -5 ? "text-[#bd7704]" : "text-fg",
      },
      {
        label: "Closed win rate",
        value: summary.winRatePct != null ? `${summary.winRatePct.toFixed(1)}%` : "—",
        hint: `${summary.wins}W / ${summary.losses}L · ${summary.stoppedCalls} stopped`,
        tone: tone(summary.winRatePct != null ? summary.winRatePct - 50 : null),
      },
      {
        label: "Profit factor",
        value:
          summary.profitFactor != null
            ? summary.profitFactor.toFixed(2)
            : summary.wins > 0
              ? "∞"
              : "—",
        hint: "gross wins ÷ gross losses",
        tone: summary.profitFactor != null && summary.profitFactor >= 1 ? "text-[#0a8f68]" : "text-fg",
      },
    ];
  }, [data, summary]);

  return (
    <section className="overflow-hidden rounded-[28px] border border-line bg-panel shadow-soft">
      <div className="flex flex-wrap items-start justify-between gap-3 px-4 pt-4 sm:px-5">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <MonoTag>Trader replay · live Centaur position history</MonoTag>
            <span className="rounded-full border border-[#d9d3f5] bg-[#f0edff] px-2 py-0.5 font-mono text-[8.5px] font-semibold uppercase tracking-[0.08em] text-[#5b48f5]">
              paper, not a promise
            </span>
          </div>
          <Heading className="mt-1.5 font-display text-[21px] font-semibold tracking-[-0.015em] text-fg sm:text-[24px]">
            What if you followed every call?
          </Heading>
          <p className="mt-1 max-w-2xl text-[12.5px] leading-relaxed text-mute">
            Search {catalog ? `${catalog.total} tracked X accounts` : "hundreds of tracked X accounts"} and
            pick up to {MAX_TRADERS}. Set hold, stop-loss and size per call, then read the paper
            equity curve against BTC.
          </p>
        </div>
        {loading ? (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-3.5 py-2 text-[12px] font-medium text-mute">
            <Loader2 className="h-3.5 w-3.5 animate-spin" /> Building replay…
          </span>
        ) : null}
      </div>

      {/* Controls */}
      <div className="mt-3.5 border-t border-line px-4 py-4 sm:px-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="w-full min-w-0 sm:flex-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-[9px] font-semibold uppercase tracking-[0.12em] text-mute">
                Basket · pick up to {MAX_TRADERS}
              </span>
              <span className="font-mono text-[9px] uppercase tracking-[0.08em] text-mute">
                {catalog ? `${catalogTotal} tracked X accounts` : "Centaur tracked X accounts"}
              </span>
            </div>

            {/* Selected basket */}
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              {selectedEntries.map((trader) => (
                <span
                  key={trader.handle}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#5b48f5] bg-[#5b48f5] py-1 pl-3 pr-1.5 font-mono text-[10.5px] font-semibold text-white"
                >
                  @{trader.handle}
                  <button
                    type="button"
                    onClick={() => toggleTrader(trader.handle)}
                    disabled={traders.length === 1}
                    aria-label={`Remove @${trader.handle} from the basket`}
                    title={
                      traders.length === 1
                        ? "Keep at least one account in the basket"
                        : `Remove @${trader.handle}`
                    }
                    className="flex h-4 w-4 items-center justify-center rounded-full bg-white/20 transition hover:bg-white/35 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <X className="h-2.5 w-2.5" strokeWidth={3} />
                  </button>
                </span>
              ))}
            </div>

            {/* Search all tracked X accounts */}
            <div className="mt-2.5 flex flex-col gap-2 sm:flex-row sm:items-center">
              <label className="flex h-9 min-w-0 flex-1 items-center gap-2 rounded-full border border-line bg-white px-3 transition focus-within:border-[#5b48f5]">
                <Search className="h-3.5 w-3.5 shrink-0 text-mute" />
                <input
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    if (e.target.value.trim()) setBrowsing(true);
                  }}
                  placeholder={
                    catalogTotal > 0
                      ? `Search all ${catalogTotal} tracked X accounts by @handle or name…`
                      : "Search tracked X accounts by @handle or name…"
                  }
                  aria-label="Search tracked X accounts"
                  autoComplete="off"
                  spellCheck={false}
                  className="min-w-0 flex-1 bg-transparent text-[12px] text-fg outline-none placeholder:text-mute"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery("")}
                    aria-label="Clear trader search"
                    className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-mute transition hover:bg-panel2 hover:text-fg"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </label>
              <button
                type="button"
                onClick={() => setBrowsing((v) => !v)}
                disabled={catalogLoading || catalogError || allTraders.length === 0}
                aria-expanded={listOpen}
                className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-full border border-line bg-white px-3.5 text-[11.5px] font-semibold text-fg transition hover:border-line2 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {browsing && !query.trim()
                  ? "Hide list"
                  : catalogTotal > 0
                    ? `Browse all ${catalogTotal}`
                    : catalogLoading
                      ? "Loading accounts…"
                      : "Browse all accounts"}
              </button>
            </div>

            {listOpen ? (
              <div className="mt-2.5 overflow-hidden rounded-[16px] border border-line bg-white">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-[#faf9ff] px-3 py-2">
                  <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-mute">
                    {query.trim()
                      ? `${matchedTraders.length} match${matchedTraders.length === 1 ? "" : "es"} for “${query.trim().slice(0, 28)}”`
                      : `All ${catalogTotal} tracked accounts · most active first`}
                  </span>
                  <span className="font-mono text-[9px] uppercase tracking-[0.08em] text-mute">
                    {traders.length}/{MAX_TRADERS} picked
                  </span>
                </div>
                {catalogLoading ? (
                  <div className="grid gap-1.5 p-2.5 sm:grid-cols-2">
                    {[0, 1, 2, 3, 4, 5].map((i) => (
                      <div key={i} className="h-10 animate-pulse rounded-[12px] bg-panel2" />
                    ))}
                  </div>
                ) : catalogError ? (
                  <p className="px-3 py-3 text-[11.5px] leading-relaxed text-mute">
                    The tracked-trader directory is unavailable right now. The selected basket still works.
                  </p>
                ) : visibleTraders.length === 0 ? (
                  <p className="px-3 py-3 text-[11.5px] leading-relaxed text-mute">
                    No tracked X account matches “{query.trim().slice(0, 32)}”. Try another @handle or name.
                  </p>
                ) : (
                  <>
                    <div className="grid max-h-[248px] gap-1.5 overflow-y-auto p-2 sm:grid-cols-2">
                      {visibleTraders.map((trader) => {
                        const picked = isPicked(trader.handle);
                        const full = !picked && traders.length >= MAX_TRADERS;
                        return (
                          <button
                            key={trader.traderId}
                            type="button"
                            aria-pressed={picked}
                            disabled={full}
                            onClick={() => toggleTrader(trader.handle)}
                            title={
                              full
                                ? `Basket is full — remove an account to add @${trader.handle}`
                                : picked
                                  ? `Remove @${trader.handle}`
                                  : `Add @${trader.handle}`
                            }
                            className={cx(
                              "flex min-w-0 items-center gap-2 rounded-[12px] border px-2.5 py-2 text-left transition active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-45",
                              picked
                                ? "border-[#bfb5f5] bg-[#f3f0ff]"
                                : "border-transparent bg-[#faf9ff] hover:border-line hover:bg-white",
                            )}
                          >
                            <span
                              className={cx(
                                "flex h-6 w-6 shrink-0 items-center justify-center rounded-full font-mono text-[9.5px] font-bold uppercase",
                                picked ? "bg-[#5b48f5] text-white" : "bg-[#efedf6] text-[#5b48f5]",
                              )}
                            >
                              {picked ? <Check className="h-3 w-3" strokeWidth={3} /> : trader.handle.slice(0, 1)}
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate font-mono text-[11px] font-semibold text-fg">
                                @{trader.handle}
                              </span>
                              <span className="block truncate text-[10.5px] leading-snug text-mute">
                                {trader.name}
                              </span>
                            </span>
                            <span className="shrink-0 text-right font-mono text-[9px] uppercase tracking-[0.04em] text-mute">
                              {traderMeta(trader)}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                    {matchedTraders.length > visibleTraders.length && (
                      <div className="border-t border-line px-3 py-2 font-mono text-[9px] uppercase tracking-[0.08em] text-mute">
                        Showing {visibleTraders.length} of {matchedTraders.length} — keep typing to narrow it down
                      </div>
                    )}
                  </>
                )}
              </div>
            ) : (
              <div className="mt-2.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="mr-1 font-mono text-[9px] uppercase tracking-[0.1em] text-mute">
                    Quick picks
                  </span>
                  {catalogLoading && featured.length === 0
                    ? [0, 1, 2, 3, 4, 5].map((i) => (
                        <span key={i} className="h-7 w-24 animate-pulse rounded-full bg-panel2" />
                      ))
                    : featured.map((trader) => {
                        const picked = isPicked(trader.handle);
                        const full = !picked && traders.length >= MAX_TRADERS;
                        return (
                          <button
                            key={trader.traderId}
                            type="button"
                            aria-pressed={picked}
                            disabled={full || (picked && traders.length === 1)}
                            onClick={() => toggleTrader(trader.handle)}
                            title={`${trader.name} · ${traderMeta(trader)}`}
                            className={cx(
                              "inline-flex items-center gap-1 rounded-full border px-2.5 py-1.5 font-mono text-[10.5px] font-semibold transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45",
                              picked
                                ? "border-[#5b48f5] bg-[#f0edff] text-[#4f3ef0]"
                                : "border-line bg-white text-fg hover:border-[#b9aff0]",
                            )}
                          >
                            {picked ? (
                              <Check className="h-2.5 w-2.5" strokeWidth={3} />
                            ) : (
                              <Plus className="h-2.5 w-2.5" strokeWidth={3} />
                            )}
                            @{trader.handle}
                          </button>
                        );
                      })}
                </div>
                {catalogError && (
                  <p className="mt-1.5 text-[11px] text-mute">
                    Trader directory unavailable right now — the selected basket still works.
                  </p>
                )}
                {!catalogLoading && !catalogError && catalogTotal > 0 && (
                  <p className="mt-1.5 font-mono text-[9px] uppercase tracking-[0.06em] text-mute/80">
                    {featured.length} quick picks · search or browse all {catalogTotal} tracked accounts
                  </p>
                )}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => {
              setBrowsing(false);
              setQuery("");
              void run(traders, holdDays, stopLossPct, sizePct);
            }}
            disabled={loading || traders.length === 0}
            className={cx(
              "inline-flex shrink-0 self-start items-center gap-1.5 rounded-full px-4 py-2.5 text-[12.5px] font-semibold transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 sm:self-auto",
              dirty
                ? "bg-[#5b48f5] text-white shadow-hero hover:bg-[#4a38e0]"
                : "border border-line bg-white text-fg hover:border-line2",
            )}
          >
            {loading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : dirty ? (
              <Play className="h-3.5 w-3.5" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" />
            )}
            {dirty ? "Run replay" : "Refresh replay"}
          </button>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <Segmented label="Hold each call" value={holdDays} options={HOLD_OPTIONS} onChange={setHoldDays} />
          <Segmented label="Stop-loss cap" value={stopLossPct} options={STOP_OPTIONS} onChange={setStopLossPct} />
          <Segmented label="Size per call" value={sizePct} options={SIZE_OPTIONS} onChange={setSizePct} />
        </div>
        <p className="mt-2.5 font-mono text-[9.5px] leading-relaxed text-mute">
          $1,000 starting capital · each taken call uses{" "}
          {Math.round((1000 * sizePct) / 100) === 1000
            ? "$1,000"
            : `$${((1000 * sizePct) / 100).toLocaleString("en-US")}`}{" "}
          from cash · no leverage · calls are skipped when cash is already deployed.
        </p>
      </div>

      {error && (
        <div className="mx-4 mb-4 flex flex-wrap items-center justify-between gap-2 rounded-[18px] bg-[#fff1f2] px-3.5 py-3 text-[12.5px] text-[#b8324f] sm:mx-5">
          <span className="min-w-0 flex-1">{error}</span>
          <button
            type="button"
            onClick={() => void run(traders, holdDays, stopLossPct, sizePct)}
            disabled={loading}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#f1c9cd] bg-white px-3.5 py-2 text-[12px] font-semibold text-[#b8324f]"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Try again
          </button>
        </div>
      )}

      {loading && !data && (
        <div className="space-y-3 border-t border-line p-4 sm:p-5">
          <div className="h-[236px] animate-pulse rounded-[20px] bg-panel2" />
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="h-[96px] animate-pulse rounded-[22px] bg-panel2" />
            ))}
          </div>
        </div>
      )}

      {data && !summary && !loading && (
        <div className="border-t border-line p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[22px] border border-dashed border-[#cfc8f2] bg-[linear-gradient(140deg,#f7f5ff_0%,#ffffff_70%)] px-4 py-4">
            <div className="min-w-0 flex-1">
              <div className="font-display text-[15.5px] font-semibold tracking-tight text-fg">
                No priced calls to replay for this basket
              </div>
              <p className="mt-0.5 max-w-xl text-[12px] leading-relaxed text-mute">
                {data.notes[0] ??
                  "Try another tracked account, a shorter hold or a different basket."}
              </p>
            </div>
            <Link
              href="/theses"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-line bg-white px-4 py-2 text-[12.5px] font-medium text-fg transition hover:border-line2"
            >
              Browse live theses <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      )}

      {data && summary && (
        <div
          className={cx(
            "border-t border-line p-4 transition-opacity sm:p-5",
            loading && "pointer-events-none opacity-50",
          )}
        >
          {/* Header summary line */}
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <div className="flex items-center gap-2">
              <span className="h-[3px] w-6 rounded-full bg-[#5b48f5]" />
              <span className="text-[12.5px] font-semibold text-fg">Following the calls</span>
              <span className={cx("font-display text-[15px] font-bold tracking-tight", tone(summary.totalReturnPct))}>
                {fmtPct(summary.totalReturnPct, 2)}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="h-0 w-6 border-t-2 border-dashed border-[#a9a3c4]" />
              <span className="text-[12.5px] font-medium text-mute">BTC</span>
              <span className={cx("font-display text-[14px] font-bold tracking-tight", tone(summary.btcReturnPct))}>
                {summary.btcReturnPct != null ? fmtPct(summary.btcReturnPct, 2) : "—"}
              </span>
            </div>
            <span className="ml-auto font-mono text-[9.5px] tracking-[0.04em] text-mute">
              {data.traders.map((t) => `@${t.handle}`).join(" + ")} · {data.params.holdDays}D hold ·{" "}
              {data.params.stopLossPct > 0 ? `-${data.params.stopLossPct}% stop` : "no stop"} ·{" "}
              {summary.callsTaken} taken{summary.callsSkipped > 0 ? ` · ${summary.callsSkipped} skipped` : ""}
            </span>
          </div>

          <div className="mt-3 rounded-[20px] border border-line bg-white px-1.5 pb-1 pt-2 sm:px-3">
            <ReplayChart points={data.points} startCapital={data.params.startCapital} />
          </div>

          {/* Stats */}
          <div className="mt-3.5 grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-6">
            {tiles.map((t, i) => (
              <div
                key={t.label}
                className={cx(
                  "rounded-[20px] border border-line bg-white px-3.5 py-3",
                  i === 0 && "border-[#d3ccf5] bg-[linear-gradient(150deg,#f3f0ff_0%,#ffffff_80%)]",
                )}
              >
                <div className="text-[10.5px] font-medium leading-snug text-mute">{t.label}</div>
                <div className={cx("mt-1.5 font-display text-[20px] font-bold leading-none tracking-tight", t.tone)}>
                  {t.value}
                </div>
                <div className="mt-1.5 text-[10px] leading-snug text-mute">{t.hint}</div>
              </div>
            ))}
          </div>

          {/* Calls */}
          {calls.length > 0 && (
            <div className="mt-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <h3 className="font-display text-[16px] font-semibold tracking-tight text-fg">
                    Calls in this replay
                  </h3>
                  <span className="font-mono text-[9.5px] uppercase tracking-[0.08em] text-mute">
                    {summary.callsTaken} of {summary.callsTotal} calls taken
                  </span>
                </div>
                {calls.length > 8 && (
                  <button
                    type="button"
                    onClick={() => setShowAll((v) => !v)}
                    className="rounded-full border border-line bg-white px-3.5 py-1.5 text-[11.5px] font-medium text-fg transition hover:border-line2"
                  >
                    {showAll ? "Show fewer" : `Show all ${calls.length}`}
                  </button>
                )}
              </div>
              <div className="mt-2.5 grid gap-2.5 lg:grid-cols-2">
                {visibleCalls.map((call) => (
                  <CallRow key={call.positionId} call={call} />
                ))}
              </div>
              {summary.callsTaken > calls.length && (
                <p className="mt-2 px-1 text-[11px] text-mute">
                  {summary.callsTaken - calls.length} taken call
                  {summary.callsTaken - calls.length === 1 ? "" : "s"} are not shown.
                </p>
              )}
            </div>
          )}

          {/* Notes and method */}
          {data.notes.length > 0 && (
            <ul className="mt-3.5 space-y-1 rounded-[18px] border border-line bg-[#faf9ff] px-4 py-3 text-[11px] leading-relaxed text-mute">
              {data.notes.map((note) => (
                <li key={note}>• {note}</li>
              ))}
            </ul>
          )}
          <p className="mt-3 rounded-[18px] border border-line bg-[#faf9ff] px-4 py-3 text-[11px] leading-relaxed text-mute">
            Method: every Centaur position for the selected tracked accounts over the last 90 days
            (entries at Centaur&apos;s recorded open price; cash starts at $1,000). Hold exits fill
            at the first daily close on or after the hold period; a stop-loss fills at the stop
            price when a daily close breaches it (daily closes only — no intraday, gap, fee or
            slippage modelling). Young calls are marked to the latest daily close. Prices come from
            Hyperliquid (crypto) and Yahoo Finance (listed assets); BTC is a buy-and-hold benchmark
            from the first call day. Short history, small sample, paper only — past results do not
            predict future returns.
          </p>
        </div>
      )}

      {!data && !loading && !error && (
        <div className="border-t border-line px-4 py-6 text-center text-[12.5px] text-mute sm:px-5">
          Pick at least one tracked account and run the replay.
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line bg-[#fbfaff] px-4 py-3 sm:px-5">
        <span className="inline-flex items-center gap-1.5 font-mono text-[9.5px] uppercase tracking-[0.08em] text-mute">
          <TrendingUp className="h-3.5 w-3.5 text-[#5b48f5]" /> Centaur position history · public daily closes · paper only
        </span>
        <Link
          href="/portfolio?tab=track"
          className="inline-flex items-center gap-1 text-[12px] font-medium text-[#5b48f5] hover:underline"
        >
          See your own Rules Curve <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </section>
  );
}
