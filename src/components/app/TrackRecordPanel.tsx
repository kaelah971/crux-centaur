"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  RefreshCw,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import { cx, StatusPill, TickerTile } from "@/components/ui";
import { MonoTag } from "./primitives";
import { fmtMoney, fmtPct, fmtUtcDateTime, isNum, signed } from "@/lib/format";
import type { TrackRecordData } from "@/lib/types";

function tone(n: number | null | undefined): string {
  if (!isNum(n)) return "text-mute";
  if (n > 0.005) return "text-[#0a8f68]";
  if (n < -0.005) return "text-[#d23c50]";
  return "text-dim";
}

export function TrackRecordPanel() {
  const [data, setData] = useState<TrackRecordData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/track-record", { cache: "no-store" });
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error?.message ?? `Request failed (HTTP ${res.status}).`);
      setData(json as TrackRecordData);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load the paper track record.");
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
  const edgeVsBtc =
    s && isNum(s.avgReturnAllPct) && isNum(s.btcReturnSinceFirstArmPct)
      ? Math.round((s.avgReturnAllPct - s.btcReturnSinceFirstArmPct) * 100) / 100
      : null;

  const tiles = s
    ? [
        {
          label: "Open paper return",
          value: s.avgOpenReturnPct != null ? fmtPct(s.avgOpenReturnPct, 2) : "—",
          hint:
            s.open > 0
              ? `avg since entry · ${s.open} open position${s.open === 1 ? "" : "s"}`
              : "no open positions yet",
          tone: tone(s.avgOpenReturnPct),
        },
        {
          label: "All-position avg return",
          value: s.avgReturnAllPct != null ? fmtPct(s.avgReturnAllPct, 2) : "—",
          hint: `${s.pricedTickets} of ${s.total} position${s.total === 1 ? "" : "s"} priced`,
          tone: tone(s.avgReturnAllPct),
        },
        {
          label: "BTC since first position",
          value:
            s.btcReturnSinceFirstArmPct != null ? fmtPct(s.btcReturnSinceFirstArmPct, 2) : "—",
          hint: s.firstArmedAt ? `from ${fmtUtcDateTime(s.firstArmedAt)}` : "track a position first",
          tone: tone(s.btcReturnSinceFirstArmPct),
        },
        {
          label: "Edge vs BTC",
          value: edgeVsBtc != null ? `${signed(edgeVsBtc, 2)} pp` : "—",
          hint: "avg position return minus BTC (simple difference)",
          tone: tone(edgeVsBtc),
        },
        {
          label: "Closed win rate",
          value: s.closedWinRatePct != null ? `${s.closedWinRatePct.toFixed(1)}%` : "—",
          hint: `${s.winners}W / ${s.losers}L · ${s.closedCount} closed with a price`,
          tone: tone(s.closedWinRatePct != null ? s.closedWinRatePct - 50 : null),
        },
      ]
    : [];

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <MonoTag>Paper track record</MonoTag>
          <h2 className="mt-1.5 font-display text-[22px] font-semibold tracking-[-0.015em] text-fg">
            Does following the rules actually pay?
          </h2>
          <p className="mt-1 max-w-2xl text-[12.5px] leading-relaxed text-mute">
            Every paper position you track is marked to live prices from its entry price. Open
            positions use the latest Hyperliquid / Yahoo Finance quote; closed positions keep the
            exit snapshot taken when you closed them. Paper only — no orders, no custody.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-full border border-line bg-panel px-3.5 py-2 text-[12px] font-medium text-fg transition hover:border-line2 disabled:opacity-60"
        >
          <RefreshCw className={cx("h-3.5 w-3.5", loading && "animate-spin")} /> Refresh
        </button>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-[18px] bg-[#fff1f2] px-3.5 py-3 text-[12.5px] text-[#b8324f]">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> {error}
        </div>
      )}

      {loading && !data && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="h-[108px] animate-pulse rounded-[22px] bg-panel2" />
          ))}
        </div>
      )}

      {s && (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
            {tiles.map((t, i) => (
              <div
                key={t.label}
                className={cx(
                  "rounded-[24px] border border-line bg-white px-4 py-4 shadow-soft",
                  i === tiles.length - 1 && "col-span-2 lg:col-span-1",
                )}
              >
                <div className="text-[11.5px] font-medium text-mute">{t.label}</div>
                <div className={cx("mt-1.5 font-display text-[26px] font-bold leading-none tracking-tight", t.tone)}>
                  {t.value}
                </div>
                <div className="mt-2 text-[10.5px] leading-snug text-mute">{t.hint}</div>
              </div>
            ))}
          </div>

          {data && data.rows.length === 0 ? (
            <div className="rounded-[24px] border border-dashed border-line2 bg-panel px-5 py-8 text-center">
              <p className="font-display text-[17px] font-semibold text-fg">No paper positions yet</p>
              <p className="mx-auto mt-1.5 max-w-md text-[12.5px] leading-relaxed text-mute">
                Open a trade card, pass it through your rules and track the thesis. From that moment
                every mark, review flag, exit trigger and close is recorded here.
              </p>
              <Link
                href="/theses"
                className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#5b48f5] px-4 py-2.5 text-[12.5px] font-semibold text-white transition hover:bg-[#4a38e0]"
              >
                Find a trade card <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          ) : (
            <div className="overflow-hidden rounded-[26px] border border-line bg-panel">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3.5 sm:px-5">
                <h3 className="font-display text-[16px] font-semibold tracking-tight text-fg">
                  Every paper position, marked to live prices
                </h3>
                <span className="font-mono text-[9.5px] uppercase tracking-[0.08em] text-mute">
                  Updated {fmtUtcDateTime(data?.generatedAt)}
                </span>
              </div>
              <div className="divide-y divide-line">
                {(data?.rows ?? []).map((r) => {
                  const shownReturn = r.isOpen ? r.returnPct : r.exitReturnPct;
                  const shownPrice = r.isOpen ? r.currentPrice : r.exitPrice;
                  return (
                    <div key={r.ticketId} className="flex flex-wrap items-center gap-3 px-4 py-3.5 sm:px-5">
                      <TickerTile symbol={r.assetSymbol} size="sm" />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          <span className="font-display text-[14px] font-bold tracking-tight text-fg">
                            {r.assetSymbol}
                          </span>
                          <span
                            className={cx(
                              "rounded-full px-2 py-0.5 font-mono text-[9px] font-bold leading-none tracking-wide",
                              r.direction === "LONG"
                                ? "bg-[#0fa875]/10 text-[#0a9468]"
                                : "bg-[#ef4468]/10 text-[#dc2f55]",
                            )}
                          >
                            {r.direction}
                          </span>
                          <StatusPill status={r.status} />
                          <span className="font-mono text-[9.5px] text-mute">
                            opened {fmtUtcDateTime(r.armedAt)}
                            {r.closedAt ? ` · closed ${fmtUtcDateTime(r.closedAt)}` : ""}
                          </span>
                        </div>
                        <Link
                          href={`/trade?asset=${r.assetId}&thesis=${r.thesisId}`}
                          className="mt-1 line-clamp-1 block text-[12.5px] font-medium text-dim transition hover:text-fg"
                        >
                          {r.thesisTitle}
                        </Link>
                        <div className="mt-1 font-mono text-[10px] text-mute">
                          entry {r.entryPrice != null ? fmtMoney(r.entryPrice) : "—"}
                          {r.entrySource && r.entrySource !== "entry snapshot" && r.entrySource !== "live quote at entry"
                            ? " (entry-time close)"
                            : ""}
                          {shownPrice != null
                            ? ` → ${r.isOpen ? "now" : "exit"} ${fmtMoney(shownPrice)}`
                            : ""}
                          {r.priceSource ? ` · ${r.priceSource}` : ""}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className={cx("font-display text-[20px] font-bold leading-none tracking-tight", tone(shownReturn))}>
                          {shownReturn != null ? fmtPct(shownReturn, 2) : "—"}
                        </div>
                        <div className="mt-1 flex items-center justify-end gap-1 font-mono text-[9px] uppercase tracking-[0.08em] text-mute">
                          {isNum(shownReturn) && shownReturn > 0 ? (
                            <TrendingUp className="h-3 w-3 text-[#0a8f68]" />
                          ) : isNum(shownReturn) && shownReturn < 0 ? (
                            <TrendingDown className="h-3 w-3 text-[#d23c50]" />
                          ) : (
                            <CheckCircle2 className="h-3 w-3" />
                          )}
                          {r.isOpen ? "paper mark" : "exit snapshot"}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <p className="rounded-[18px] border border-line bg-panel/60 px-4 py-3 text-[11.5px] leading-relaxed text-mute">
            Honest read: returns are simple directional % from the live price when the position was
            opened to the latest mark (or the close snapshot). BTC benchmark uses Hyperliquid 1h
            closes from the first position timestamp; the edge figure is a simple difference, not
            compounded, and the sample is small — it grows as you use CRUX.
            {data && data.degraded.length > 0 ? ` Notes: ${data.degraded.slice(0, 2).join(" ")}` : ""}
          </p>
        </>
      )}
    </section>
  );
}
