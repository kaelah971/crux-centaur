import { cache } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  Crosshair,
  ShieldCheck,
  Target,
  Users,
} from "lucide-react";
import { LogoMark, SideBadge, cx } from "@/components/ui";
import { MonoTag, TickerAvatar } from "@/components/app/primitives";
import { SharePageActions } from "@/components/app/ShareThesis";
import { summarizePositions } from "@/lib/book-engine";
import { describeCentaurError } from "@/lib/centaur";
import { fmtMoney, fmtPercentPlain, isNum, truncate } from "@/lib/format";
import { buildInspectBundle, buildRadarData, fetchOpenPositions } from "@/lib/hydrate";
import { sanitizeBelief, thesisCardApiUrl } from "@/lib/share-card";
import { computeTradeRead } from "@/lib/trade-read";
import type {
  AssetInfo,
  AssetPositionSummary,
  InspectBundle,
  ThesisSummary,
} from "@/lib/types";

export const dynamic = "force-dynamic";

const SITE = "https://crux-centaur.vercel.app";

interface ShareData {
  ok: boolean;
  reason?: string;
  thesisId: number;
  assetId: number | null;
  belief: string;
  bundle?: InspectBundle;
  thesis?: ThesisSummary;
  asset?: AssetInfo;
  positions?: AssetPositionSummary | null;
  positionsNote?: string | null;
}

const loadShare = cache(
  async (thesisId: number, assetParam: number | null, belief: string): Promise<ShareData> => {
    if (!Number.isInteger(thesisId) || thesisId <= 0) {
      return { ok: false, reason: "That thesis id is not valid.", thesisId, assetId: null, belief };
    }
    let assetId = assetParam;
    if (assetId === null || !Number.isInteger(assetId) || assetId <= 0) {
      try {
        const radar = await buildRadarData();
        assetId = radar.theses.find((t) => t.id === thesisId)?.assetId ?? null;
      } catch {
        assetId = null;
      }
    }
    if (assetId === null || assetId <= 0) {
      return {
        ok: false,
        reason: "This thesis is not on the live Centaur tape right now.",
        thesisId,
        assetId: null,
        belief,
      };
    }
    let bundle: InspectBundle;
    try {
      bundle = await buildInspectBundle(assetId, thesisId);
    } catch (err) {
      return { ok: false, reason: describeCentaurError(err), thesisId, assetId, belief };
    }
    const thesis = bundle.selectedThesis?.summary ?? null;
    if (!thesis) {
      return {
        ok: false,
        reason: "Centaur has no live thesis with this id on that asset right now.",
        thesisId,
        assetId,
        belief,
      };
    }
    let positions: AssetPositionSummary | null = null;
    let positionsNote: string | null = null;
    try {
      const pr = await fetchOpenPositions([assetId], 200);
      if (pr) {
        positions = summarizePositions(
          assetId,
          pr.data.results ?? [],
          Boolean(pr.data.meta?.hasMore),
        );
      }
    } catch {
      positionsNote = "Open-position book unavailable right now.";
    }
    return {
      ok: true,
      thesisId,
      assetId,
      belief,
      bundle,
      thesis,
      asset: bundle.asset,
      positions,
      positionsNote,
    };
  },
);

function parseArgs(sp: Record<string, string | string[] | undefined>, rawId: string) {
  const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
  const id = Number(rawId);
  const aRaw = first(sp.a).trim();
  const a = /^\d+$/.test(aRaw) ? Number(aRaw) : null;
  const belief = sanitizeBelief(first(sp.b));
  return { id, a, belief };
}

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}): Promise<Metadata> {
  const { id: rawId } = await params;
  const sp = await searchParams;
  const { id, a, belief } = parseArgs(sp, rawId);
  const share = await loadShare(id, a, belief);
  if (!share.ok || !share.thesis || !share.asset || !share.assetId) {
    return {
      title: "Thesis card · CRUX",
      description: "Live Centaur theses checked by CRUX — real charts, live positioning, your rules.",
    };
  }
  const side = share.thesis.side === "short" ? "SHORT" : "LONG";
  const title = `${side} ${share.asset.symbol} — ${truncate(share.thesis.title, 72)} · CRUX card`;
  const wrongIf = (share.thesis.wrongIf ?? "").trim();
  const description = wrongIf
    ? `Invalidated if: ${truncate(wrongIf, 160)}`
    : "A live Centaur thesis checked by CRUX.";
  const image = `${SITE}${thesisCardApiUrl(id, share.assetId, { belief: belief || null })}`;
  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "article",
      images: [{ url: image, width: 1200, height: 630, alt: `${side} ${share.asset.symbol} thesis card` }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [image],
    },
  };
}

function StatTile({
  k,
  v,
  tone,
  sub,
  hint,
}: {
  k: string;
  v: string;
  tone?: string;
  sub: string;
  hint?: string;
}) {
  return (
    <div className="min-w-0 rounded-[18px] border border-line bg-white/85 px-3.5 py-3">
      <div className="font-mono text-[9px] font-semibold uppercase tracking-[0.12em] text-mute">{k}</div>
      <div className={cx("mt-1 font-display text-[17px] font-bold leading-tight tracking-tight", tone ?? "text-fg")}>
        {v}
      </div>
      <div className="mt-1 text-[11.5px] leading-snug text-mute">{sub}</div>
      {hint ? <div className="mt-1 font-mono text-[9.5px] text-mute">{hint}</div> : null}
    </div>
  );
}

export default async function ThesisSharePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id: rawId } = await params;
  const sp = await searchParams;
  const { id, a, belief } = parseArgs(sp, rawId);
  const share = await loadShare(id, a, belief);

  if (!share.ok || !share.thesis || !share.asset || !share.assetId) {
    return (
      <div className="min-h-screen bg-[linear-gradient(160deg,#ffffff_0%,#f7f5ff_45%,#efecff_100%)]">
        <header className="mx-auto flex max-w-[860px] items-center justify-between gap-3 px-4 py-5 sm:px-6">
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
        </header>
        <main className="mx-auto max-w-[640px] px-4 py-10 sm:px-6">
          <div className="rounded-[28px] border border-line bg-white p-6 text-center shadow-soft">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#5b48f5]/10 text-[#5b48f5]">
              <Crosshair className="h-5 w-5" />
            </span>
            <h1 className="mt-3 font-display text-[23px] font-semibold tracking-tight text-fg">
              This thesis card isn&apos;t available right now
            </h1>
            <p className="mx-auto mt-2 max-w-sm text-[13px] leading-relaxed text-mute">
              {share.reason ?? "The thesis may have ended or been merged since the link was shared."}{" "}
              CRUX cards only ever show live Centaur data — nothing is faked to fill the gap.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              <Link
                href="/app"
                className="inline-flex items-center gap-1.5 rounded-full bg-[#5b48f5] px-5 py-2.5 text-[13px] font-semibold text-white transition hover:bg-[#4a38e0]"
              >
                Open CRUX <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
              <Link
                href="/"
                className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-5 py-2.5 text-[13px] font-medium text-fg transition hover:border-line2"
              >
                crux-centaur.vercel.app
              </Link>
            </div>
          </div>
        </main>
      </div>
    );
  }

  const { bundle, thesis, asset, positions, positionsNote } = share;
  const assetId = share.assetId as number;
  const signals = bundle?.signals ?? {};
  const read = computeTradeRead({ signals, side: thesis.side, chaseLimitPct: 8 });
  const lead = bundle?.backers?.[0] ?? null;
  const backers = bundle?.backers ?? [];
  const holdingCount = bundle?.holdingCount ?? null;
  const backersTotal = bundle?.selectedThesis?.detail?.backers?.total ?? thesis.backerCount ?? 0;
  const wrongIf = (thesis.wrongIf ?? "").trim();
  const sideLabel = thesis.side === "short" ? "Short" : "Long";
  const tradeHref = `/trade?asset=${assetId}&thesis=${thesis.id}`;

  const driftHint =
    read.avgEntry != null ? `Crowd avg entry ${fmtMoney(read.avgEntry)}` : "No open-entry reference";
  const leadLine = lead
    ? `Lead ${truncate(lead.traderName, 24)}${
        isNum(lead.winRate30d) && isNum(lead.scored30d)
          ? ` · ${fmtPercentPlain(lead.winRate30d, 1)} 30D win · ${lead.scored30d} scored`
          : " · no 30D record yet"
      }`
    : "Backers of this live thesis";

  return (
    <div className="min-h-screen bg-[linear-gradient(160deg,#ffffff_0%,#f7f5ff_45%,#efecff_100%)] pb-14">
      {/* Top bar */}
      <header className="mx-auto flex max-w-[860px] flex-wrap items-center justify-between gap-3 px-4 pb-4 pt-5 sm:px-6">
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
          href={tradeHref}
          className="inline-flex items-center gap-1.5 rounded-full bg-[#5b48f5] px-4 py-2 text-[12.5px] font-semibold text-white transition hover:bg-[#4a38e0]"
        >
          Open in CRUX <ArrowUpRight className="h-3.5 w-3.5" />
        </Link>
      </header>

      <main className="mx-auto max-w-[860px] px-4 sm:px-6">
        {/* Card */}
        <section className="overflow-hidden rounded-[30px] border border-line bg-[linear-gradient(165deg,#ffffff_0%,#fbfaff_48%,#f1efff_100%)] shadow-[0_30px_80px_-40px_rgba(45,32,120,0.4)]">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line/80 px-5 py-3.5 sm:px-6">
            <div className="flex flex-wrap items-center gap-2">
              <SideBadge side={thesis.side} />
              <span className="font-mono text-[9.5px] font-semibold uppercase tracking-[0.12em] text-mute">
                {String(thesis.status)} · thesis #{thesis.id}
              </span>
            </div>
            <span className="inline-flex items-center gap-1.5 font-mono text-[9.5px] uppercase tracking-[0.1em] text-mute">
              <span className="h-1.5 w-1.5 rounded-full bg-[#0fa875]" />
              Live Centaur API v2
            </span>
          </div>

          <div className="px-5 py-5 sm:px-6 sm:py-6">
            {/* Asset */}
            <div className="flex flex-wrap items-center gap-3">
              <TickerAvatar symbol={asset.symbol} size="md" />
              <div className="min-w-0">
                <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                  <h1 className="font-display text-[36px] font-bold leading-none tracking-[-0.03em] text-fg sm:text-[44px]">
                    {asset.symbol}
                  </h1>
                  <span className="text-[14px] text-mute">{asset.name}</span>
                  <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-mute">
                    {sideLabel} thesis
                  </span>
                </div>
              </div>
            </div>

            {/* The sharer's take */}
            {belief ? (
              <div className="mt-4 rounded-[18px] border border-[#d9d3f5] bg-[#f0edff] px-4 py-3">
                <div className="font-mono text-[9px] font-semibold uppercase tracking-[0.14em] text-[#4f3ef0]">
                  The take
                </div>
                <p className="mt-1 text-[16px] font-semibold leading-snug tracking-[-0.01em] text-[#2c2350] sm:text-[18px]">
                  &ldquo;{belief}&rdquo;
                </p>
              </div>
            ) : null}

            {/* Claim */}
            <h2 className="mt-4 font-display text-[22px] font-semibold leading-snug tracking-[-0.015em] text-fg sm:text-[26px]">
              {thesis.title}
            </h2>

            {/* Invalidation rule */}
            <div
              className={cx(
                "mt-4 rounded-[18px] border px-4 py-3.5",
                wrongIf ? "border-[#f1c9cd] bg-[#fff5f5]" : "border-line bg-[#f8f7ff]",
              )}
            >
              <div
                className={cx(
                  "flex items-center gap-1.5 font-mono text-[9px] font-semibold uppercase tracking-[0.12em]",
                  wrongIf ? "text-[#d23c50]" : "text-mute",
                )}
              >
                <Target className="h-3 w-3" /> What proves it wrong?
              </div>
              <p
                className={cx(
                  "mt-1.5 text-[14px] font-medium leading-relaxed sm:text-[15px]",
                  wrongIf ? "text-[#7d2536]" : "text-mute",
                )}
              >
                {wrongIf || "No written invalidation rule on this thesis yet — CRUX needs one to track an exit."}
              </p>
            </div>

            {/* Three reads */}
            <div className="mt-4 grid gap-2.5 sm:grid-cols-3">
              <StatTile
                k="Am I late?"
                v={read.driftHeadline}
                tone={
                  read.driftTone === "good"
                    ? "text-[#0a8f68]"
                    : read.driftTone === "warn"
                      ? "text-[#b87812]"
                      : undefined
                }
                sub={read.driftHint}
                hint={driftHint}
              />
              <StatTile
                k="Who's in it?"
                v={`${backersTotal} backer${backersTotal === 1 ? "" : "s"}${holdingCount != null ? ` · ${holdingCount} holding` : ""}`}
                sub={leadLine}
                hint={
                  positions && positions.totalOpen > 0
                    ? `Open now: ${positions.openLongCount} long / ${positions.openShortCount} short · ${positions.distinctHolders} holders`
                    : positionsNote ?? undefined
                }
              />
              <StatTile
                k="Open interest"
                v={positions && positions.totalOpen > 0 ? `${positions.openLongCount}L · ${positions.openShortCount}S` : "—"}
                tone="text-[#4f3ef0]"
                sub={
                  positions && positions.totalOpen > 0
                    ? `${positions.distinctHolders} distinct holders on Centaur's open-position book`
                    : positionsNote ?? "No open positions on Centaur's book right now"
                }
              />
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[10px] uppercase tracking-[0.08em] text-mute">
              {thesis.category ? <span>{thesis.category}</span> : null}
              {thesis.horizon ? <span>· {thesis.horizon}</span> : null}
              <span>· invalidation rule {wrongIf ? "on file" : "missing"}</span>
              <span>· paper only</span>
            </div>
          </div>
        </section>

        {/* Share actions */}
        <div className="mt-4">
          <SharePageActions
            target={{
              assetId,
              thesisId: thesis.id,
              symbol: asset.symbol,
              side: thesis.side,
              title: thesis.title,
              wrongIf: thesis.wrongIf ?? null,
              belief: belief || null,
            }}
          />
        </div>

        <div className="mt-5 grid gap-4 md:grid-cols-[minmax(0,1fr)_290px]">
          {/* Backers */}
          <section className="rounded-[26px] border border-line bg-white/85 p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <MonoTag>Backers of this thesis</MonoTag>
              <span className="font-mono text-[9px] uppercase tracking-[0.08em] text-mute">
                Centaur · holding vs backed only
              </span>
            </div>
            {backers.length === 0 ? (
              <p className="mt-2.5 text-[12.5px] leading-relaxed text-mute">
                Centaur returned no backer list for this thesis right now.
              </p>
            ) : (
              <ul className="mt-3 space-y-2.5">
                {backers.slice(0, 6).map((b) => (
                  <li key={b.traderId} className="flex items-center gap-2.5">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#f0edff] font-mono text-[10px] font-bold text-[#4f3ef0]">
                      {b.traderName.trim().slice(0, 2).toUpperCase()}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                        <span className="truncate text-[13px] font-semibold text-fg">{b.traderName}</span>
                        {b.holding ? (
                          <span className="rounded-full bg-[#0fa875]/10 px-1.5 py-0.5 font-mono text-[8.5px] font-bold uppercase leading-none tracking-[0.06em] text-[#0a7a57]">
                            Holding
                          </span>
                        ) : (
                          <span className="rounded-full bg-[#17142b]/[0.05] px-1.5 py-0.5 font-mono text-[8.5px] font-bold uppercase leading-none tracking-[0.06em] text-mute">
                            Backed only
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 font-mono text-[9.5px] text-mute">
                        {b.handle ? `@${b.handle}` : `Trader #${b.traderId}`}
                        {isNum(b.winRate30d) && isNum(b.scored30d)
                          ? ` · ${fmtPercentPlain(b.winRate30d, 1)} 30D win · ${b.scored30d} scored`
                          : " · no 30D record"}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-3 text-[11px] leading-relaxed text-mute">
              &ldquo;Backed only&rdquo; means the trader voiced the thesis without an open position Centaur
              can see. Data is live and changes as traders act.
            </p>
          </section>

          {/* CTA */}
          <aside className="space-y-4">
            <div className="rounded-[26px] border border-[#d3ccf5] bg-[linear-gradient(160deg,#f3f0ff_0%,#ffffff_80%)] p-4 sm:p-5">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-[#5b48f5] shadow-soft">
                  <ShieldCheck className="h-4 w-4" />
                </span>
                <MonoTag>Run it through your rules</MonoTag>
              </div>
              <h3 className="mt-2.5 font-display text-[18px] font-semibold leading-snug tracking-tight text-fg">
                Is this trade allowed for you?
              </h3>
              <p className="mt-1.5 text-[12.5px] leading-relaxed text-mute">
                CRUX checks this live thesis against your saved guardrails, then opens a paper
                position tracked against its invalidation rule.
              </p>
              <Link
                href={tradeHref}
                className="mt-3.5 inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#5b48f5] px-4 py-3 text-[13px] font-semibold text-white shadow-hero transition hover:bg-[#4a38e0]"
              >
                Check it against my rules <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              <p className="mt-2.5 text-center font-mono text-[9px] uppercase tracking-[0.1em] text-mute">
                Paper only · no orders · no custody
              </p>
            </div>
            <div className="rounded-[22px] border border-line bg-white/70 px-4 py-3.5 text-[11.5px] leading-relaxed text-mute">
              <div className="flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.1em] text-mute">
                <Users className="h-3 w-3" /> Built on live Centaur data
              </div>
              <p className="mt-1.5">
                Claims, invalidation rules, backers, holdings, open positions and track records come
                from Centaur API v2. Prices and entry drift come from Centaur&apos;s live signal
                snapshot. Cards reflect the tape at load time.
              </p>
              <Link
                href="/"
                className="mt-2 inline-flex items-center gap-1 font-semibold text-[#5b48f5] hover:underline"
              >
                crux-centaur.vercel.app <ArrowUpRight className="h-3 w-3" />
              </Link>
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}
