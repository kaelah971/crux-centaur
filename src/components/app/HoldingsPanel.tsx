"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  Crosshair,
  ExternalLink,
  ShieldCheck,
  Target,
  Users,
} from "lucide-react";
import { cx, SideBadge } from "@/components/ui";
import { TickerAvatar } from "./primitives";
import { HoldingsSearch } from "./HoldingsSearch";
import { fmtMoney, fmtPct, fmtPercentPlain, fmtUtcDate, isNum, safeUrl } from "@/lib/format";
import type { HoldingCheckData, HoldingState } from "@/lib/types";

const SUGGESTIONS = ["BTC", "ETH", "NVDA", "COHR", "SP500", "CRWV", "MU", "HOOD"];

const STATE_STYLE: Record<HoldingState, { label: string; cls: string; dot: string }> = {
  ALIVE: { label: "Reason alive", cls: "border-[#bfe7d6] bg-[#eefbf5] text-[#0a7a57]", dot: "bg-[#0fa875]" },
  CROWDED: { label: "Alive · crowded", cls: "border-[#f0d9ae] bg-[#fff7e8] text-[#9a6200]", dot: "bg-[#b87812]" },
  STALE: { label: "Going quiet", cls: "border-[#f0d9ae] bg-[#fff7e8] text-[#9a6200]", dot: "bg-[#b87812]" },
  ENDED: { label: "Reason ended", cls: "border-[#f1c9cd] bg-[#fff1f2] text-[#d23c50]", dot: "bg-[#ef4468]" },
  NO_REASON: { label: "No live reason", cls: "border-line bg-[#f7f6fb] text-dim", dot: "bg-[#a9a3c4]" },
};

const TONE_TEXT: Record<string, string> = {
  good: "text-[#0a8f68]",
  warn: "text-[#9a6200]",
  bad: "text-[#d23c50]",
  mute: "text-fg",
};

function Tile({ k, v, tone, sub }: { k: string; v: string; tone?: string; sub: string }) {
  return (
    <div className="min-w-0 rounded-[18px] border border-line bg-[#fbfaff] px-3.5 py-3">
      <div className="font-mono text-[9px] font-semibold uppercase tracking-[0.12em] text-mute">{k}</div>
      <div className={cx("mt-1 font-display text-[17px] font-bold leading-tight tracking-tight", tone ?? "text-fg")}>
        {v}
      </div>
      <div className="mt-1 text-[11.5px] leading-snug text-mute">{sub}</div>
    </div>
  );
}

export function HoldingsPanel({ initialSymbol = "" }: { initialSymbol?: string }) {
  const symbol = initialSymbol.trim().toUpperCase();
  const [data, setData] = useState<HoldingCheckData | null>(null);
  const [loading, setLoading] = useState(Boolean(symbol));
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!symbol) return;
    try {
      const res = await fetch(`/api/holdings-check?symbol=${encodeURIComponent(symbol)}`, {
        cache: "no-store",
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error?.message ?? `Request failed (HTTP ${res.status}).`);
      setData(json as HoldingCheckData);
      setError(null);
    } catch (err) {
      setData(null);
      setError(err instanceof Error ? err.message : "Could not check this holding.");
    } finally {
      setLoading(false);
    }
  }, [symbol]);

  useEffect(() => {
    if (!symbol) {
      const reset = window.setTimeout(() => {
        setData(null);
        setError(null);
        setLoading(false);
      }, 0);
      return () => window.clearTimeout(reset);
    }
    const kick = window.setTimeout(() => {
      setData(null);
      setError(null);
      setLoading(true);
      void load();
    }, 0);
    return () => window.clearTimeout(kick);
  }, [load, symbol]);

  const search = (
    <HoldingsSearch
      key={symbol || "start"}
      initial={symbol}
      suggestions={SUGGESTIONS.filter((s) => s !== symbol).slice(0, 6)}
      basePath="/portfolio?tab=holdings"
    />
  );

  const st = data ? STATE_STYLE[data.state] : null;
  const thesis = data?.thesis ?? null;
  const read = data?.read ?? null;
  const positions = data?.positions ?? null;
  const liveThesis =
    data && thesis && (data.state === "ALIVE" || data.state === "CROWDED" || data.state === "STALE")
      ? thesis
      : null;
  const backersTotal = thesis?.backerCount ?? 0;

  return (
    <section className="overflow-hidden rounded-[28px] border border-line bg-panel shadow-soft">
      {/* Header + search */}
      <div className="px-4 pb-4 pt-4 sm:px-5 sm:pt-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#d9d3f5] bg-[#f0edff] text-[#5b48f5]">
              <Crosshair className="h-4 w-4" />
            </span>
            <div>
              <div className="font-mono text-[9.5px] font-semibold uppercase tracking-[0.14em] text-mute">
                Holdings check · live Centaur data
              </div>
              <h2 className="mt-0.5 font-display text-[21px] font-semibold leading-tight tracking-[-0.015em] text-fg sm:text-[24px]">
                Why do I still hold this?
              </h2>
            </div>
          </div>
          <Link
            href={symbol ? `/holdings?symbol=${encodeURIComponent(symbol)}` : "/holdings"}
            target="_blank"
            className="inline-flex items-center gap-1 rounded-full border border-line bg-white px-3.5 py-2 text-[12px] font-medium text-fg transition hover:border-line2"
          >
            Shareable page <ExternalLink className="h-3 w-3 text-[#5b48f5]" />
          </Link>
        </div>
        <p className="mt-2 max-w-2xl text-[12.5px] leading-relaxed text-mute">
          Type a ticker you hold. CRUX reads the live Centaur thesis behind it — is the reason alive,
          crowded, ended, or gone — and who is actually still holding.
        </p>
        <div className="mt-3">{search}</div>
      </div>

      {/* Result */}
      <div className="border-t border-line px-4 py-4 sm:px-5 sm:py-5">
        {!symbol && (
          <div className="space-y-3">
            <div className="grid gap-2.5 sm:grid-cols-2">
              {[
                { s: "ALIVE" as HoldingState, h: "Reason alive", b: "Centaur still tracks the thesis and its backers — the invalidation rule is what would prove it wrong." },
                { s: "CROWDED" as HoldingState, h: "Alive — but crowded", b: "Thesis live, but the crowd is already stacked on your side. Late exits risk being exit liquidity." },
                { s: "ENDED" as HoldingState, h: "Reason ended", b: "Centaur ended it — invalidated, played out or expired. Your old reason is no longer live." },
                { s: "NO_REASON" as HoldingState, h: "No live reason", b: "No live thesis on that ticker. CRUX says so instead of inventing one." },
              ].map((x) => (
                <div key={x.s} className="flex items-start gap-2.5 rounded-[18px] border border-line bg-white/80 px-3.5 py-3">
                  <span className={cx("mt-0.5 shrink-0 rounded-full border px-2 py-0.5 font-mono text-[8.5px] font-bold uppercase leading-none tracking-[0.06em]", STATE_STYLE[x.s].cls)}>
                    {x.h}
                  </span>
                  <span className="min-w-0 text-[11.5px] leading-relaxed text-mute">{x.b}</span>
                </div>
              ))}
            </div>
            <p className="text-[11.5px] leading-relaxed text-mute">
              Try one of the tickers above, or open the public tool at{" "}
              <Link href="/holdings" className="font-semibold text-[#5b48f5] hover:underline">
                /holdings
              </Link>
              .
            </p>
          </div>
        )}

        {symbol && loading && !data && (
          <div className="space-y-3">
            <div className="h-[86px] animate-pulse rounded-[20px] bg-panel2" />
            <div className="grid gap-2.5 sm:grid-cols-3">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-[84px] animate-pulse rounded-[18px] bg-panel2" />
              ))}
            </div>
          </div>
        )}

        {symbol && !loading && error && (
          <div className="rounded-[20px] border border-[#f1c9cd] bg-[#fff5f5] px-4 py-4">
            <div className="flex items-center gap-2 font-display text-[16px] font-semibold text-[#c9304e]">
              <Crosshair className="h-4 w-4" /> Couldn&apos;t check {symbol}
            </div>
            <p className="mt-1.5 text-[12.5px] leading-relaxed text-[#7d2536]">{error}</p>
            <p className="mt-1.5 text-[11.5px] leading-relaxed text-mute">
              Search by the ticker Centaur tracks — e.g. BTC, ETH, NVDA, COHR, CRWV, SP500, MU.
            </p>
          </div>
        )}

        {symbol && data && st && (
          <div className="space-y-3.5">
            {/* Strip */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className={cx("inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-bold uppercase leading-none tracking-[0.06em]", st.cls)}>
                <span className={cx("h-1.5 w-1.5 rounded-full", st.dot)} />
                {st.label}
              </span>
              <div className="flex items-center gap-2">
                {data.livePrice != null && (
                  <span className="font-display text-[15px] font-bold tracking-tight text-fg">
                    {fmtMoney(data.livePrice)}
                    {data.changePct != null && (
                      <span className={cx("ml-1.5 font-mono text-[11px] font-semibold", data.changePct >= 0 ? "text-[#0a8f68]" : "text-[#d23c50]")}>
                        {fmtPct(data.changePct, 2)}
                      </span>
                    )}
                  </span>
                )}
                <span className="font-mono text-[9px] uppercase tracking-[0.08em] text-mute">
                  {data.priceSource ?? "live Centaur API v2"}
                </span>
              </div>
            </div>

            {/* Asset + verdict */}
            <div className="flex flex-wrap items-center gap-2.5">
              <TickerAvatar symbol={data.asset.symbol} size="sm" />
              <span className="font-display text-[24px] font-bold leading-none tracking-[-0.02em] text-fg">
                {data.asset.symbol}
              </span>
              <span className="text-[13px] text-mute">{data.asset.name}</span>
            </div>
            <div>
              <h3 className={cx("font-display text-[20px] font-semibold leading-snug tracking-[-0.015em] sm:text-[22px]", TONE_TEXT[data.tone] ?? "text-fg")}>
                {data.headline}
              </h3>
              <p className="mt-1.5 max-w-2xl text-[13px] leading-relaxed text-[#3d3659]">{data.body}</p>
            </div>

            {thesis && (
              <>
                <div className="flex flex-wrap items-center gap-1.5">
                  <SideBadge side={thesis.side} />
                  <span className="rounded-full border border-line bg-white px-2.5 py-1 font-mono text-[9.5px] font-semibold uppercase leading-none tracking-[0.08em] text-dim">
                    {thesis.status}
                  </span>
                  {thesis.category && (
                    <span className="rounded-full border border-line bg-white px-2.5 py-1 font-mono text-[9.5px] uppercase leading-none tracking-[0.08em] text-mute">
                      {thesis.category}
                    </span>
                  )}
                  {thesis.horizon && (
                    <span className="rounded-full border border-line bg-white px-2.5 py-1 font-mono text-[9.5px] uppercase leading-none tracking-[0.08em] text-mute">
                      {thesis.horizon}
                    </span>
                  )}
                  <span className="font-mono text-[9.5px] text-mute">thesis #{thesis.id}</span>
                </div>

                <h4 className="font-display text-[17px] font-semibold leading-snug tracking-[-0.01em] text-fg sm:text-[18px]">
                  {thesis.title}
                </h4>

                {data.state === "ENDED" && thesis.endedReason ? (
                  <div className="rounded-[18px] border border-[#f1c9cd] bg-[#fff5f5] px-4 py-3">
                    <div className="font-mono text-[9px] font-semibold uppercase tracking-[0.12em] text-[#d23c50]">
                      Ended · {thesis.endedReason.replace(/_/g, " ")} · {fmtUtcDate(thesis.endedAt)}
                    </div>
                    {thesis.wrongIf && (
                      <p className="mt-1.5 text-[12.5px] leading-relaxed text-[#7d2536]">
                        <span className="font-semibold">Its invalidation rule was: </span>
                        {thesis.wrongIf}
                      </p>
                    )}
                    {thesis.citation && safeUrl(thesis.citation.url) && (
                      <a
                        href={safeUrl(thesis.citation.url) as string}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-1.5 inline-flex items-center gap-1 text-[11.5px] font-semibold text-[#4f3ef0] hover:underline"
                      >
                        {thesis.citation.title} <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                ) : thesis.wrongIf ? (
                  <div className="rounded-[18px] border border-[#f1c9cd] bg-[#fff5f5] px-4 py-3">
                    <div className="flex items-center gap-1.5 font-mono text-[9px] font-semibold uppercase tracking-[0.12em] text-[#d23c50]">
                      <Target className="h-3 w-3" /> What proves it wrong?
                    </div>
                    <p className="mt-1.5 text-[13px] font-medium leading-relaxed text-[#7d2536]">
                      {thesis.wrongIf}
                    </p>
                  </div>
                ) : null}

                {/* Tiles */}
                <div className="grid gap-2.5 sm:grid-cols-3">
                  {liveThesis && read ? (
                    <>
                      <Tile
                        k="Am I late?"
                        v={read.driftHeadline}
                        tone={read.driftTone === "good" ? "text-[#0a8f68]" : read.driftTone === "warn" ? "text-[#b87812]" : undefined}
                        sub={read.avgEntry != null ? `${read.driftHint} · avg ${fmtMoney(read.avgEntry)}` : read.driftHint}
                      />
                      <Tile
                        k="Who's in it?"
                        v={`${backersTotal} backer${backersTotal === 1 ? "" : "s"}${thesis.holdingCount != null ? ` · ${thesis.holdingCount} holding` : ""}`}
                        sub={
                          thesis.leadName
                            ? `Lead ${thesis.leadName}${isNum(thesis.leadWinRatePct) && isNum(thesis.leadSample) ? ` · ${fmtPercentPlain(thesis.leadWinRatePct, 1)} 30D win · ${thesis.leadSample} scored` : " · no 30D record"}`
                            : "Backers of this live thesis"
                        }
                      />
                      <Tile
                        k="Open interest"
                        v={positions && positions.totalOpen > 0 ? `${positions.openLongCount}L · ${positions.openShortCount}S` : "—"}
                        tone="text-[#4f3ef0]"
                        sub={
                          positions && positions.totalOpen > 0
                            ? `${positions.distinctHolders} distinct holders · avg ${positions.avgOpenReturnPct != null ? fmtPct(positions.avgOpenReturnPct, 1) : "—"}`
                            : "No open positions on Centaur's book right now"
                        }
                      />
                    </>
                  ) : (
                    <>
                      <Tile
                        k="Ended"
                        v={thesis.endedReason ? thesis.endedReason.replace(/_/g, " ") : "ended"}
                        sub={thesis.endedAt ? `Centaur ended it on ${fmtUtcDate(thesis.endedAt)}` : "No end date on record"}
                        tone={data.tone === "bad" ? "text-[#d23c50]" : undefined}
                      />
                      <Tile k="Backers at end" v={`${thesis.backerCount}`} sub="Traders who had voiced this thesis" />
                      <Tile
                        k="Open interest now"
                        v={positions && positions.totalOpen > 0 ? `${positions.openLongCount}L · ${positions.openShortCount}S` : "—"}
                        tone="text-[#4f3ef0]"
                        sub={
                          positions && positions.totalOpen > 0
                            ? `${positions.distinctHolders} distinct holders on the book now`
                            : "No open positions on Centaur's book right now"
                        }
                      />
                    </>
                  )}
                </div>

                {/* Backers */}
                {data.backers.length > 0 && (
                  <div className="rounded-[18px] border border-line bg-white/85 px-3.5 py-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[9px] font-semibold uppercase tracking-[0.12em] text-mute">
                        <Users className="mr-1 inline h-3 w-3" /> Backers — holding vs backed only
                      </span>
                      <span className="font-mono text-[9px] text-mute">Centaur</span>
                    </div>
                    <ul className="mt-2 grid gap-x-5 gap-y-1.5 sm:grid-cols-2">
                      {data.backers.slice(0, 4).map((b) => (
                        <li key={b.traderId} className="flex min-w-0 items-center gap-1.5 text-[12px]">
                          <span className="truncate font-semibold text-fg">{b.traderName}</span>
                          {b.holding ? (
                            <span className="shrink-0 rounded-full bg-[#0fa875]/10 px-1.5 py-0.5 font-mono text-[8px] font-bold uppercase leading-none tracking-[0.06em] text-[#0a7a57]">
                              Holding
                            </span>
                          ) : (
                            <span className="shrink-0 rounded-full bg-[#17142b]/[0.05] px-1.5 py-0.5 font-mono text-[8px] font-bold uppercase leading-none tracking-[0.06em] text-mute">
                              Backed only
                            </span>
                          )}
                          <span className="truncate font-mono text-[9.5px] text-mute">
                            {isNum(b.winRate30d) && isNum(b.scored30d) ? `${fmtPercentPlain(b.winRate30d, 1)} · ${b.scored30d} scored` : ""}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </>
            )}

            {!thesis && positions && (
              <div className="grid gap-2.5 sm:grid-cols-2">
                <Tile
                  k="Open interest now"
                  v={positions.totalOpen > 0 ? `${positions.openLongCount}L · ${positions.openShortCount}S` : "—"}
                  tone="text-[#4f3ef0]"
                  sub={
                    positions.totalOpen > 0
                      ? `${positions.distinctHolders} distinct holders on Centaur's book`
                      : "No open positions on Centaur's book right now"
                  }
                />
                <Tile
                  k="Live price"
                  v={data.livePrice != null ? fmtMoney(data.livePrice) : "—"}
                  sub={data.priceSource ? `${data.priceSource} · live quote` : "Live quote unavailable"}
                />
              </div>
            )}

            {/* CTAs */}
            <div className="flex flex-wrap items-center gap-2">
              {liveThesis ? (
                <>
                  <Link
                    href={`/trade?asset=${data.asset.id}&thesis=${liveThesis.id}`}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#5b48f5] px-4 py-2.5 text-[12.5px] font-semibold text-white shadow-hero transition hover:bg-[#4a38e0] active:scale-[0.98]"
                  >
                    <ShieldCheck className="h-3.5 w-3.5" /> Track this thesis <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                  <Link
                    href={`/thesis/${liveThesis.id}?a=${data.asset.id}`}
                    className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-4 py-2.5 text-[12.5px] font-medium text-fg transition hover:border-line2"
                  >
                    Share card <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                </>
              ) : (
                <>
                  <Link
                    href="/theses"
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#5b48f5] px-4 py-2.5 text-[12.5px] font-semibold text-white shadow-hero transition hover:bg-[#4a38e0] active:scale-[0.98]"
                  >
                    {data.state === "ENDED" ? "Find a live thesis that passes" : "See live theses in CRUX"}{" "}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                  <Link
                    href={`/holdings?symbol=${encodeURIComponent(symbol)}`}
                    className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-4 py-2.5 text-[12.5px] font-medium text-fg transition hover:border-line2"
                  >
                    Public page <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                </>
              )}
            </div>

            <p className="font-mono text-[9.5px] uppercase leading-relaxed tracking-[0.08em] text-mute">
              Centaur API v2 · live prices Hyperliquid / Yahoo · paper only · research, not advice
              {data.degraded.length > 0 ? ` · notes: ${data.degraded.slice(0, 2).join(" ")}` : ""}
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
