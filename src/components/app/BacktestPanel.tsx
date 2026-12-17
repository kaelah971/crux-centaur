"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, FlaskConical, RefreshCw } from "lucide-react";
import { cx, SideBadge } from "@/components/ui";
import { MonoTag } from "./primitives";
import { fmtPct, fmtUtcDate, isNum, truncate } from "@/lib/format";
import type { BacktestData, BacktestRow } from "@/lib/types";

function tone(n: number | null | undefined): string {
  if (!isNum(n)) return "text-mute";
  if (n > 0.005) return "text-[#0a8f68]";
  if (n < -0.005) return "text-[#d23c50]";
  return "text-dim";
}

const REASON_STYLE: Record<string, string> = {
  invalidated: "bg-[#ef4468]/10 text-[#c9304e]",
  played_out: "bg-[#dd8b05]/15 text-[#9a6603]",
  target_hit: "bg-[#0fa875]/12 text-[#0a8a63]",
  expired: "bg-[#17142b]/[0.06] text-[#5e5b71]",
};

function reasonChip(reason: string): string {
  return REASON_STYLE[reason] ?? REASON_STYLE.expired;
}

export function BacktestPanel() {
  const [data, setData] = useState<BacktestData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/backtest", { cache: "no-store" });
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error?.message ?? `Request failed (HTTP ${res.status}).`);
      setData(json as BacktestData);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load the ended-thesis review.");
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
  const rows = data?.rows ?? [];
  const directional = rows.filter((r) => r.directional && (r.side === "long" || r.side === "short"));
  const visible = showAll ? directional : directional.slice(0, 8);

  const insight = (() => {
    if (!s || s.nSinceEnd === 0 || s.avgSinceEndPct == null) return null;
    const avg = s.avgSinceEndPct;
    if (Math.abs(avg) < 0.25) {
      return `Ended does not mean a short. On average these ${s.nSinceEnd} theses moved roughly flat after Centaur ended them (${fmtPct(avg, 2)} in the thesis direction). The point is not to predict the next move — it is to write down what would prove the idea wrong before you copy it, then keep the record.`;
    }
    if (avg < 0) {
      return `After Centaur ended these ${s.nSinceEnd} theses, price kept moving against the thesis on average (${fmtPct(avg, 2)} in the thesis direction) — ending the reason was on the right side of the market.`;
    }
    return `After Centaur ended these ${s.nSinceEnd} theses, price tended to rebound in the thesis direction (${fmtPct(avg, 2)}). Ending a thesis marks the end of the reason, not the top or bottom of the asset — which is why CRUX tracks positions against a written invalidation rule instead of a blind fade.`;
  })();

  const tiles = s
    ? [
        {
          label: "Ended theses sampled",
          value: `${s.sample}`,
          hint: `${s.directionalSample} directional standard · newest ${data?.windowEndedLimit ?? 50} from Centaur`,
          tone: "text-fg",
        },
        {
          label: "Moved in thesis direction since end",
          value: s.avgSinceEndPct != null ? fmtPct(s.avgSinceEndPct, 2) : "—",
          hint: `avg · n=${s.nSinceEnd} with a post-end daily close (median ${s.medianSinceEndPct != null ? fmtPct(s.medianSinceEndPct, 2) : "—"})`,
          tone: tone(s.avgSinceEndPct),
        },
        {
          label: "Kept losing after the end",
          value: s.keptLosingPct != null ? `${s.keptLosingPct.toFixed(0)}%` : "—",
          hint: `share where price kept moving against the thesis after Centaur ended it · n=${s.nSinceEnd}`,
          tone: s.keptLosingPct != null && s.keptLosingPct >= 50 ? "text-[#d23c50]" : "text-dim",
        },
        {
          label: "Carried a written invalidation rule",
          value: s.withWrongIfPct != null ? `${s.withWrongIfPct.toFixed(0)}%` : "—",
          hint: "every directional ended thesis with an explicit invalidation on file",
          tone: "text-[#4f3ef0]",
        },
      ]
    : [];

  return (
    <section className="rounded-[28px] border border-line bg-panel shadow-soft">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-4 py-4 sm:px-5">
        <div>
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#17142b] text-white">
              <FlaskConical className="h-4 w-4" />
            </span>
            <MonoTag>Ended-thesis review · evidence, not signals</MonoTag>
          </div>
          <h2 className="mt-2 font-display text-[21px] font-semibold tracking-[-0.015em] text-fg sm:text-[24px]">
            What actually happens after Centaur ends a thesis?
          </h2>
          <p className="mt-1 max-w-2xl text-[12.5px] leading-relaxed text-mute">
            We took the newest ended theses from Centaur, waited for the first daily close after each
            end, and measured the asset&apos;s move in the thesis&apos;s own direction since then.
            Negative = the thesis kept losing after it ended. Nothing here is simulated or filled in —
            theses without a public daily price series stay in the sample with no return.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-3.5 py-2 text-[12px] font-medium text-fg transition hover:border-line2 disabled:opacity-60"
        >
          <RefreshCw className={cx("h-3.5 w-3.5", loading && "animate-spin")} /> Re-run review
        </button>
      </div>

      {error && (
        <div className="mx-4 mt-4 flex items-start gap-2 rounded-[18px] bg-[#fff1f2] px-3.5 py-3 text-[12.5px] text-[#b8324f] sm:mx-5">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> {error}
        </div>
      )}

      {loading && !data && (
        <div className="grid gap-3 p-4 sm:grid-cols-2 sm:p-5 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-[118px] animate-pulse rounded-[22px] bg-panel2" />
          ))}
        </div>
      )}

      {s && (
        <div className="p-4 sm:p-5">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {tiles.map((t, i) => (
              <div
                key={t.label}
                className={cx(
                  "rounded-[22px] border border-line bg-white px-4 py-3.5",
                  i === 0 && "col-span-2 lg:col-span-1",
                )}
              >
                <div className="text-[11px] font-medium leading-snug text-mute">{t.label}</div>
                <div className={cx("mt-1.5 font-display text-[28px] font-bold leading-none tracking-tight", t.tone)}>
                  {t.value}
                </div>
                <div className="mt-2 text-[10.5px] leading-snug text-mute">{t.hint}</div>
              </div>
            ))}
          </div>

          {insight && (
            <div className="mt-3.5 rounded-[20px] border border-[#d9d3f5] bg-[#f3f0ff] px-4 py-3.5 text-[13px] font-medium leading-relaxed text-[#2c2350]">
              {insight}
            </div>
          )}

          {/* By end reason */}
          {s.byReason.length > 0 && (
            <div className="mt-4 overflow-hidden rounded-[20px] border border-line">
              <div className="hidden grid-cols-[1.2fr_0.6fr_0.6fr_0.8fr_0.8fr_0.8fr] gap-2 bg-[#f8f7ff] px-4 py-2.5 font-mono text-[9px] uppercase tracking-[0.08em] text-mute sm:grid">
                <span>End reason</span>
                <span className="text-right">Theses</span>
                <span className="text-right">Priced</span>
                <span className="text-right">Avg since end</span>
                <span className="text-right">Median</span>
                <span className="text-right">Kept losing</span>
              </div>
              {s.byReason.map((r) => (
                <div
                  key={r.reason}
                  className="grid grid-cols-2 gap-2 border-t border-line px-4 py-3 text-[12px] sm:grid-cols-[1.2fr_0.6fr_0.6fr_0.8fr_0.8fr_0.8fr] sm:items-center"
                >
                  <span className="flex items-center gap-2 font-medium text-fg">
                    <span className={cx("rounded-full px-2 py-0.5 font-mono text-[9px] font-semibold uppercase leading-none", reasonChip(r.reason))}>
                      {r.reason.replace("_", " ")}
                    </span>
                  </span>
                  <span className="text-right font-mono text-[11.5px] text-fg">{r.count}</span>
                  <span className="text-right font-mono text-[11.5px] text-mute">{r.nSinceEnd}</span>
                  <span className={cx("text-right font-mono text-[11.5px] font-semibold", tone(r.avgSinceEndPct))}>
                    {r.avgSinceEndPct != null ? fmtPct(r.avgSinceEndPct, 2) : "—"}
                  </span>
                  <span className={cx("text-right font-mono text-[11.5px]", tone(r.medianSinceEndPct))}>
                    {r.medianSinceEndPct != null ? fmtPct(r.medianSinceEndPct, 2) : "—"}
                  </span>
                  <span className="text-right font-mono text-[11.5px] font-semibold text-fg">
                    {r.keptLosingPct != null ? `${r.keptLosingPct.toFixed(0)}%` : "—"}
                  </span>
                </div>
              ))}
            </div>
          )}

          {/* Rows */}
          {directional.length > 0 && (
            <div className="mt-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-[16px] font-semibold tracking-tight text-fg">
                  Review rows <span className="font-normal text-mute">({directional.length} directional ended theses)</span>
                </h3>
                {directional.length > 8 && (
                  <button
                    type="button"
                    onClick={() => setShowAll((v) => !v)}
                    className="rounded-full border border-line px-3.5 py-1.5 text-[11.5px] font-medium text-fg transition hover:border-line2"
                  >
                    {showAll ? "Show fewer" : `Show all ${directional.length}`}
                  </button>
                )}
              </div>
              <ul className="mt-2.5 divide-y divide-line overflow-hidden rounded-[20px] border border-line bg-white">
                {visible.map((r: BacktestRow) => (
                  <li key={r.thesisId} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-4 py-3">
                    <span className="flex w-[108px] shrink-0 items-center gap-2">
                      <span className="font-display text-[13px] font-bold tracking-tight text-fg">
                        {r.assetSymbol}
                      </span>
                      <SideBadge side={r.side} />
                    </span>
                    <span className="min-w-0 flex-1 basis-[220px]">
                      <span className="line-clamp-1 block text-[12.5px] font-medium text-fg">
                        {r.title}
                      </span>
                      <span className="mt-0.5 flex flex-wrap items-center gap-x-2 font-mono text-[9.5px] text-mute">
                        <span className={cx("rounded-full px-1.5 py-0.5 font-semibold uppercase leading-none", reasonChip(r.endReason))}>
                          {r.endReason.replace("_", " ")}
                        </span>
                        <span>ended {fmtUtcDate(r.endedAt)}</span>
                        <span>· {r.backerCount} backers</span>
                        <span>· {r.citations} citation{r.citations === 1 ? "" : "s"}</span>
                        {r.hasWrongIf ? <span className="text-[#4f3ef0]">· invalidation rule on file</span> : null}
                      </span>
                    </span>
                    <span className="shrink-0 text-right">
                      <span className={cx("block font-mono text-[12.5px] font-semibold", tone(r.returnSinceEndPct))}>
                        {r.returnSinceEndPct != null ? fmtPct(r.returnSinceEndPct, 2) : "no post-end close yet"}
                      </span>
                      <span className="mt-0.5 block font-mono text-[9px] uppercase tracking-[0.06em] text-mute">
                        in thesis direction since end
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <p className="mt-3.5 rounded-[18px] border border-line bg-[#faf9ff] px-4 py-3 text-[11px] leading-relaxed text-mute">
            Method: ended theses from <span className="font-mono">GET /v2/theses?state=ended</span> (newest{" "}
            {data?.windowEndedLimit ?? 50}); daily closes from Hyperliquid daily candles (crypto) and
            Yahoo Finance daily charts (stocks, ETFs, commodities). Since-end = first daily close on or
            after the end moment → latest close, flipped for shorts. Daily data only; theses that ended
            before a post-end close exists show &ldquo;no post-end close yet&rdquo;; renamed/private tickers
            without a public series are excluded from the average. This is an observational review, not
            investment advice or a guarantee of future edge.
            {data && data.errors.length > 0
              ? ` ${data.errors.length} series unavailable (${truncate(data.errors.join(" · "), 220)}).`
              : ""}
          </p>
        </div>
      )}
    </section>
  );
}
