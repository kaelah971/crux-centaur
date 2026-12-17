import type { Metadata } from "next";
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
import { LogoMark, SideBadge, cx } from "@/components/ui";
import { MonoTag, TickerAvatar } from "@/components/app/primitives";
import { HoldingsSearch } from "@/components/app/HoldingsSearch";
import { describeCentaurError } from "@/lib/centaur";
import { fmtMoney, fmtPct, fmtPercentPlain, fmtUtcDate, isNum, safeUrl, signed } from "@/lib/format";
import { HoldingInputError, buildHoldingCheck } from "@/lib/holdings";
import { buildRadarData } from "@/lib/hydrate";
import type { AssetInfo, HoldingCheckData, HoldingState, ThesisSummary } from "@/lib/types";

export const dynamic = "force-dynamic";

const FALLBACK_SYMBOLS = ["BTC", "ETH", "NVDA", "COHR", "SP500", "CRWV", "MU", "HOOD"];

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

function first(v: string | string[] | undefined): string {
  return (Array.isArray(v) ? v[0] : v) ?? "";
}

function parseSymbol(sp: Record<string, string | string[] | undefined>): string {
  return first(sp.symbol)
    .trim()
    .replace(/^\$/, "")
    .toUpperCase()
    .replace(/[^A-Z0-9.^=-]/g, "")
    .slice(0, 16);
}

async function loadLiveTheses(): Promise<{
  symbols: string[];
  top: { thesis: ThesisSummary; asset: AssetInfo }[];
}> {
  try {
    const radar = await buildRadarData();
    const assets = new Map<number, AssetInfo>(
      Object.values(radar.assetMap).map((a) => [a.id, a]),
    );
    const directional = radar.theses.filter(
      (t): t is ThesisSummary & { assetId: number } =>
        typeof t.assetId === "number" &&
        t.kind === "standard" &&
        (t.side === "long" || t.side === "short") &&
        !t.end &&
        (t.status === "active" || t.status === "emerging"),
    );
    const symbols = Array.from(
      new Set(directional.map((t) => assets.get(t.assetId)?.symbol).filter(Boolean) as string[]),
    ).slice(0, 8);
    const top = directional
      .slice(0, 5)
      .map((t) => ({ thesis: t as ThesisSummary, asset: assets.get(t.assetId) }))
      .filter((x): x is { thesis: ThesisSummary; asset: AssetInfo } => Boolean(x.asset));
    return { symbols: symbols.length > 0 ? symbols : FALLBACK_SYMBOLS, top };
  } catch {
    return { symbols: FALLBACK_SYMBOLS, top: [] };
  }
}

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}): Promise<Metadata> {
  const sp = await searchParams;
  const symbol = parseSymbol(sp);
  const title = symbol ? `Why do I still hold ${symbol}? · CRUX` : "Why do I still hold this? · CRUX";
  const description =
    "Type a ticker you hold. CRUX checks the live Centaur thesis behind it — is the reason alive, crowded, ended or gone — and who is actually still holding. Live data, paper only.";
  return {
    title,
    description,
    openGraph: { title, description },
    twitter: { card: "summary", title, description },
  };
}

function HoldHeader() {
  return (
    <header className="mx-auto flex max-w-[860px] flex-wrap items-center justify-between gap-3 px-4 pb-2 pt-5 sm:px-6">
      <Link href="/" className="flex items-center gap-2.5">
        <span className="flex h-9 w-9 items-center justify-center rounded-[12px] border border-[#d9d3f5] bg-[#f0edff] text-[#5b48f5]">
          <LogoMark className="h-[17px] w-[17px]" />
        </span>
        <span className="leading-none">
          <span className="block font-display text-[17px] font-bold tracking-[0.14em] text-fg">CRUX</span>
          <span className="mt-1 block font-mono text-[8.5px] uppercase tracking-[0.13em] text-mute">
            Permission layer for agentic social trades
          </span>
        </span>
      </Link>
      <Link
        href="/portfolio?tab=holdings"
        className="inline-flex items-center gap-1.5 rounded-full bg-[#5b48f5] px-4 py-2 text-[12.5px] font-semibold text-white transition hover:bg-[#4a38e0]"
      >
        Open in CRUX <ArrowUpRight className="h-3.5 w-3.5" />
      </Link>
    </header>
  );
}

function Tile({
  k,
  v,
  tone,
  sub,
}: {
  k: string;
  v: string;
  tone?: string;
  sub: string;
}) {
  return (
    <div className="min-w-0 rounded-[18px] border border-line bg-white/85 px-3.5 py-3">
      <div className="font-mono text-[9px] font-semibold uppercase tracking-[0.12em] text-mute">{k}</div>
      <div className={cx("mt-1 font-display text-[17px] font-bold leading-tight tracking-tight", tone ?? "text-fg")}>
        {v}
      </div>
      <div className="mt-1 text-[11.5px] leading-snug text-mute">{sub}</div>
    </div>
  );
}

export default async function HoldingsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const symbol = parseSymbol(sp);
  const { symbols, top } = await loadLiveTheses();

  let data: HoldingCheckData | null = null;
  let errMsg: string | null = null;
  if (symbol) {
    try {
      data = await buildHoldingCheck({ symbol });
    } catch (err) {
      errMsg = err instanceof HoldingInputError ? err.message : describeCentaurError(err);
    }
  }

  const search = (
    <HoldingsSearch key={symbol || "start"} initial={symbol} suggestions={symbols.filter((s) => s !== symbol).slice(0, 7)} />
  );

  const liveThesis =
    data && data.thesis && (data.state === "ALIVE" || data.state === "CROWDED" || data.state === "STALE")
      ? data.thesis
      : null;
  const st = data ? STATE_STYLE[data.state] : null;
  const thesis = data?.thesis ?? null;
  const read = data?.read ?? null;
  const positions = data?.positions ?? null;
  const backersTotal = thesis?.backerCount ?? 0;

  return (
    <div className="min-h-screen bg-[linear-gradient(160deg,#ffffff_0%,#f7f5ff_45%,#efecff_100%)] pb-16">
      <HoldHeader />
      <main className="mx-auto max-w-[860px] px-4 sm:px-6">
        {/* Hero + search */}
        <section className="pb-1 pt-4">
          <MonoTag>Holdings check · live Centaur data</MonoTag>
          <h1 className="mt-1.5 font-display text-[32px] font-semibold leading-[1.04] tracking-[-0.03em] text-fg sm:text-[42px]">
            Why do I still hold this?
          </h1>
          <p className="mt-2 max-w-xl text-[13.5px] leading-relaxed text-mute">
            Type a ticker you own. CRUX checks the live Centaur thesis behind it — is the reason
            alive, crowded, ended, or gone — and who is actually still holding.
          </p>
          <div className="mt-4">{search}</div>
        </section>

        {/* Result */}
        {symbol && data && st && (
          <>
            <section className="mt-4 overflow-hidden rounded-[30px] border border-line bg-[linear-gradient(165deg,#ffffff_0%,#fbfaff_48%,#f1efff_100%)] shadow-[0_30px_80px_-40px_rgba(45,32,120,0.4)]">
              {/* Top strip */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line/80 px-5 py-3.5 sm:px-6">
                <span className={cx("inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11.5px] font-bold uppercase leading-none tracking-[0.06em]", st.cls)}>
                  <span className={cx("h-1.5 w-1.5 rounded-full", st.dot)} />
                  {st.label}
                </span>
                <div className="flex items-center gap-2.5">
                  {data.livePrice != null && (
                    <span className="font-display text-[16px] font-bold tracking-tight text-fg">
                      {fmtMoney(data.livePrice)}
                      {data.changePct != null && (
                        <span
                          className={cx(
                            "ml-1.5 font-mono text-[11.5px] font-semibold",
                            data.changePct >= 0 ? "text-[#0a8f68]" : "text-[#d23c50]",
                          )}
                        >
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

              <div className="px-5 py-5 sm:px-6 sm:py-6">
                {/* Asset */}
                <div className="flex flex-wrap items-center gap-3">
                  <TickerAvatar symbol={data.asset.symbol} size="md" />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                      <h2 className="font-display text-[34px] font-bold leading-none tracking-[-0.03em] text-fg sm:text-[40px]">
                        {data.asset.symbol}
                      </h2>
                      <span className="text-[14px] text-mute">{data.asset.name}</span>
                      {data.asset.assetClass && (
                        <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-mute">
                          {data.asset.assetClass}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Verdict copy */}
                <h3
                  className={cx(
                    "mt-4 font-display text-[23px] font-semibold leading-snug tracking-[-0.02em] sm:text-[27px]",
                    TONE_TEXT[data.tone] ?? "text-fg",
                  )}
                >
                  {data.headline}
                </h3>
                <p className="mt-2 max-w-2xl text-[13.5px] leading-relaxed text-[#3d3659] sm:text-[14px]">
                  {data.body}
                </p>

                {thesis && (
                  <>
                    <div className="mt-4 flex flex-wrap items-center gap-1.5">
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

                    <h4 className="mt-2.5 font-display text-[18px] font-semibold leading-snug tracking-[-0.01em] text-fg sm:text-[20px]">
                      {thesis.title}
                    </h4>

                    {/* Wrong-if or ended-reason box */}
                    {data.state === "ENDED" && thesis.endedReason ? (
                      <div className="mt-3.5 rounded-[18px] border border-[#f1c9cd] bg-[#fff5f5] px-4 py-3.5">
                        <div className="font-mono text-[9px] font-semibold uppercase tracking-[0.12em] text-[#d23c50]">
                          Ended · {thesis.endedReason.replace(/_/g, " ")} · {fmtUtcDate(thesis.endedAt)}
                        </div>
                        {thesis.wrongIf && (
                          <p className="mt-1.5 text-[13px] leading-relaxed text-[#7d2536]">
                            <span className="font-semibold">Its invalidation rule was: </span>
                            {thesis.wrongIf}
                          </p>
                        )}
                        {thesis.citation && safeUrl(thesis.citation.url) && (
                          <a
                            href={safeUrl(thesis.citation.url) as string}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-2 inline-flex items-center gap-1 text-[12px] font-semibold text-[#4f3ef0] hover:underline"
                          >
                            {thesis.citation.title} <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </div>
                    ) : thesis.wrongIf ? (
                      <div className="mt-3.5 rounded-[18px] border border-[#f1c9cd] bg-[#fff5f5] px-4 py-3.5">
                        <div className="flex items-center gap-1.5 font-mono text-[9px] font-semibold uppercase tracking-[0.12em] text-[#d23c50]">
                          <Target className="h-3 w-3" /> What proves it wrong?
                        </div>
                        <p className="mt-1.5 text-[13.5px] font-medium leading-relaxed text-[#7d2536] sm:text-[14px]">
                          {thesis.wrongIf}
                        </p>
                      </div>
                    ) : null}

                    {/* Tiles */}
                    <div className="mt-4 grid gap-2.5 sm:grid-cols-3">
                      {liveThesis && read ? (
                        <>
                          <Tile
                            k="Am I late?"
                            v={read.driftHeadline}
                            tone={
                              read.driftTone === "good"
                                ? "text-[#0a8f68]"
                                : read.driftTone === "warn"
                                  ? "text-[#b87812]"
                                  : undefined
                            }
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
                      <div className="mt-4 rounded-[20px] border border-line bg-white/80 px-4 py-3.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[9px] font-semibold uppercase tracking-[0.12em] text-mute">
                            <Users className="mr-1 inline h-3 w-3" /> Backers — holding vs backed only
                          </span>
                          <span className="font-mono text-[9px] text-mute">Centaur</span>
                        </div>
                        <ul className="mt-2.5 space-y-2">
                          {data.backers.slice(0, 5).map((b) => (
                            <li key={b.traderId} className="flex items-center gap-2.5">
                              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#f0edff] font-mono text-[9.5px] font-bold text-[#4f3ef0]">
                                {b.traderName.trim().slice(0, 2).toUpperCase()}
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className="flex flex-wrap items-center gap-1.5">
                                  <span className="truncate text-[12.5px] font-semibold text-fg">
                                    {b.traderName}
                                  </span>
                                  {b.holding ? (
                                    <span className="rounded-full bg-[#0fa875]/10 px-1.5 py-0.5 font-mono text-[8.5px] font-bold uppercase leading-none tracking-[0.06em] text-[#0a7a57]">
                                      Holding
                                    </span>
                                  ) : (
                                    <span className="rounded-full bg-[#17142b]/[0.05] px-1.5 py-0.5 font-mono text-[8.5px] font-bold uppercase leading-none tracking-[0.06em] text-mute">
                                      Backed only
                                    </span>
                                  )}
                                  <span className="font-mono text-[9.5px] text-mute">
                                    {b.handle ? `@${b.handle}` : `#${b.traderId}`}
                                    {isNum(b.winRate30d) && isNum(b.scored30d)
                                      ? ` · ${fmtPercentPlain(b.winRate30d, 1)} 30D win · ${b.scored30d} scored`
                                      : ""}
                                  </span>
                                </span>
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </>
                )}

                {!thesis && data.state === "NO_REASON" && (
                  <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
                    <Tile
                      k="Open interest now"
                      v={positions && positions.totalOpen > 0 ? `${positions.openLongCount}L · ${positions.openShortCount}S` : "—"}
                      tone="text-[#4f3ef0]"
                      sub={
                        positions && positions.totalOpen > 0
                          ? `${positions.distinctHolders} distinct holders on Centaur's book`
                          : "No open positions on Centaur's book right now"
                      }
                    />
                    <Tile
                      k="Crowd if there is one"
                      v={
                        data.livePrice != null && data.changePct != null
                          ? `${signed(data.changePct, 2)}% today`
                          : data.livePrice != null
                            ? fmtMoney(data.livePrice)
                            : "—"
                      }
                      sub="No live thesis = no Centaur read to lean on"
                    />
                  </div>
                )}

                {/* CTAs */}
                <div className="mt-5 flex flex-wrap items-center gap-2.5">
                  {liveThesis ? (
                    <>
                      <Link
                        href={`/trade?asset=${data.asset.id}&thesis=${liveThesis.id}`}
                        className="inline-flex items-center gap-2 rounded-full bg-[#5b48f5] px-5 py-3 text-[13.5px] font-semibold text-white shadow-hero transition hover:bg-[#4a38e0] active:scale-[0.98]"
                      >
                        <ShieldCheck className="h-4 w-4" /> Track this thesis <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                      <Link
                        href={`/thesis/${liveThesis.id}?a=${data.asset.id}`}
                        className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-4 py-3 text-[12.5px] font-medium text-fg transition hover:border-line2"
                      >
                        Share card <ArrowUpRight className="h-3.5 w-3.5" />
                      </Link>
                    </>
                  ) : (
                    <>
                      <Link
                        href="/theses"
                        className="inline-flex items-center gap-2 rounded-full bg-[#5b48f5] px-5 py-3 text-[13.5px] font-semibold text-white shadow-hero transition hover:bg-[#4a38e0] active:scale-[0.98]"
                      >
                        {data.state === "ENDED" ? "Find a live thesis that passes" : "See live theses in CRUX"}{" "}
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                      <Link
                        href={`/portfolio?tab=holdings&symbol=${encodeURIComponent(symbol)}`}
                        className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-4 py-3 text-[12.5px] font-medium text-fg transition hover:border-line2"
                      >
                        Open in CRUX <ArrowUpRight className="h-3.5 w-3.5" />
                      </Link>
                    </>
                  )}
                </div>

                <p className="mt-4 font-mono text-[9.5px] uppercase tracking-[0.08em] leading-relaxed text-mute">
                  Centaur API v2 · live prices Hyperliquid / Yahoo · paper only · research, not advice
                  {data.degraded.length > 0 ? ` · notes: ${data.degraded.slice(0, 2).join(" ")}` : ""}
                </p>
              </div>
            </section>

            {/* State legend */}
            <section className="mt-4 grid gap-2.5 sm:grid-cols-2">
              {[
                { s: "ALIVE", h: "Reason alive", b: "Centaur still tracks the thesis and its backers. The invalidation rule is what would prove it wrong." },
                { s: "CROWDED", h: "Alive — but crowded", b: "The thesis is live, but the crowd is already stacked on your side. Late exits risk being exit liquidity." },
                { s: "STALE", h: "Going quiet", b: "The thesis is still on file but no recent backer voices — the reason is losing its support." },
                { s: "ENDED", h: "Reason ended", b: "Centaur ended it — invalidated, played out or expired. Your old reason is no longer live; what's the new one?" },
              ].map((x) => (
                <div key={x.s} className="flex items-start gap-2.5 rounded-[18px] border border-line bg-white/70 px-3.5 py-3">
                  <span className={cx("mt-0.5 rounded-full border px-2 py-0.5 font-mono text-[8.5px] font-bold uppercase leading-none tracking-[0.06em]", STATE_STYLE[x.s as HoldingState].cls)}>
                    {x.h}
                  </span>
                  <span className="min-w-0 text-[11.5px] leading-relaxed text-mute">{x.b}</span>
                </div>
              ))}
            </section>
          </>
        )}

        {/* Unknown ticker / error */}
        {symbol && !data && (
          <section className="mt-4 rounded-[26px] border border-[#f1c9cd] bg-[#fff5f5] px-5 py-5">
            <div className="flex items-center gap-2 font-display text-[17px] font-semibold text-[#c9304e]">
              <Crosshair className="h-4 w-4" /> Couldn&apos;t check {symbol}
            </div>
            <p className="mt-1.5 text-[13px] leading-relaxed text-[#7d2536]">
              {errMsg ?? "Centaur returned no data for that ticker."}
            </p>
            <p className="mt-1.5 text-[12px] leading-relaxed text-mute">
              Search by the ticker Centaur tracks — e.g. BTC, ETH, NVDA, COHR, CRWV, SP500, MU.
            </p>
          </section>
        )}

        {/* Landing: no symbol yet */}
        {!symbol && (
          <section className="mt-5 grid gap-4">
            <div className="rounded-[26px] border border-line bg-white/80 p-4 sm:p-5">
              <MonoTag>How to read it</MonoTag>
              <div className="mt-2.5 grid gap-2 text-[12.5px] leading-relaxed text-dim">
                <p>
                  <b className="font-semibold text-fg">The reason is the trade.</b> Centaur tracks the
                  falsifiable thesis behind a call — its claim, its backers and the exact condition that
                  would prove it wrong. If the reason is dead, holding is a new decision.
                </p>
                <p>
                  <b className="font-semibold text-fg">&ldquo;Holding&rdquo; is not &ldquo;backed&rdquo;.</b>{" "}
                  CRUX shows which backers actually hold an open position and which only talked — plus
                  live open interest on Centaur&apos;s book.
                </p>
                <p>
                  <b className="font-semibold text-fg">No invented reasons.</b> If Centaur has no live
                  thesis on your ticker, CRUX says so instead of making one up.
                </p>
              </div>
            </div>

            {top.length > 0 && (
              <div className="rounded-[26px] border border-line bg-white/80 p-4 sm:p-5">
                <div className="flex items-center justify-between gap-2">
                  <MonoTag>Live theses right now</MonoTag>
                  <span className="font-mono text-[9px] uppercase tracking-[0.08em] text-mute">
                    tap to see the card
                  </span>
                </div>
                <ul className="mt-2.5 divide-y divide-line">
                  {top.map(({ thesis: t, asset: a }) => (
                    <li key={t.id}>
                      <Link
                        href={`/holdings?symbol=${encodeURIComponent(a.symbol)}`}
                        className="flex items-center gap-3 py-2.5 transition hover:opacity-80"
                      >
                        <TickerAvatar symbol={a.symbol} size="xs" />
                        <span className="min-w-0 flex-1">
                          <span className="flex flex-wrap items-center gap-1.5">
                            <span className="font-display text-[13px] font-bold tracking-tight text-fg">
                              {a.symbol}
                            </span>
                            <SideBadge side={t.side} />
                            <span className="font-mono text-[9.5px] text-mute">
                              {t.backerCount} backers
                            </span>
                          </span>
                          <span className="mt-0.5 line-clamp-1 block text-[12px] font-medium text-dim">
                            {t.title}
                          </span>
                        </span>
                        <ArrowRight className="h-3.5 w-3.5 shrink-0 text-mute" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        )}

        <footer className="mt-7 flex flex-wrap items-center justify-between gap-2 px-1 text-[11px] text-mute">
          <span>CRUX · a permission layer for agentic social trades · paper only, no orders, no custody</span>
          <Link href="/" className="inline-flex items-center gap-1 font-medium text-[#4f3ef0] hover:underline">
            crux-centaur.vercel.app <ArrowUpRight className="h-3 w-3" />
          </Link>
        </footer>
      </main>
    </div>
  );
}
