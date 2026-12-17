import type { NextRequest } from "next/server";
import { ImageResponse } from "next/og";
import { summarizePositions } from "@/lib/book-engine";
import { fmtMoney } from "@/lib/format";
import { buildInspectBundle, fetchOpenPositions } from "@/lib/hydrate";
import { computeTradeRead } from "@/lib/trade-read";
import { sanitizeBelief } from "@/lib/share-card";
import { truncate } from "@/lib/format";
import type { AssetPositionSummary, MarketRegime } from "@/lib/types";

export const dynamic = "force-dynamic";

const REGIME_META: Record<MarketRegime, { label: string; color: string }> = {
  EXIT_LIQUIDITY_TRAP: { label: "CROWDED TRADE", color: "#d23c50" },
  STEALTH_ALPHA: { label: "STEALTH ALPHA", color: "#0a8f68" },
  CROWDED_MOMENTUM: { label: "CROWDED MOMENTUM", color: "#b87812" },
  NEUTRAL_DISCOVERY: { label: "NEUTRAL DISCOVERY", color: "#4f3ef0" },
};

const DRIFT_COLOR: Record<string, string> = {
  good: "#0a8f68",
  warn: "#b87812",
  ink: "#17142b",
  mute: "#6b6485",
};

function CardLogo() {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          width: 46,
          height: 46,
          borderRadius: 12,
          border: "1px solid rgba(91,72,245,0.45)",
          background: "rgba(91,72,245,0.10)",
          color: "#5b48f5",
          fontSize: 28,
          fontWeight: 700,
        }}
      >
        X
      </div>
      <div style={{ display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", fontSize: 25, fontWeight: 700, letterSpacing: 4, color: "#17142b" }}>CRUX</div>
        <div style={{ display: "flex", fontSize: 11, letterSpacing: 3, color: "#6b6485" }}>
          PERMISSION LAYER FOR AGENTIC SOCIAL TRADES
        </div>
      </div>
    </div>
  );
}

function Pill({ label, color, filled = false }: { label: string; color: string; filled?: boolean }) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        padding: "6px 15px",
        borderRadius: 999,
        background: filled ? color : `${color}18`,
        border: `1px solid ${color}`,
        color: filled ? "#ffffff" : color,
        fontSize: 16,
        fontWeight: 700,
        letterSpacing: 1.4,
      }}
    >
      {label}
    </div>
  );
}

function StatCell({ k, v, vColor, sub }: { k: string; v: string; vColor: string; sub: string }) {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        flex: 1,
        padding: "14px 18px",
        borderRadius: 18,
        background: "rgba(255,255,255,0.88)",
        border: "1px solid #e2dcfa",
      }}
    >
      <div style={{ display: "flex", fontSize: 11, fontWeight: 700, letterSpacing: 1.6, color: "#6b6485" }}>{k}</div>
      <div style={{ display: "flex", fontSize: 23, fontWeight: 800, color: vColor, marginTop: 5, lineHeight: 1.15 }}>
        {v}
      </div>
      <div style={{ display: "flex", fontSize: 12.5, color: "#6b6485", marginTop: 4, lineHeight: 1.3 }}>{sub}</div>
    </div>
  );
}

export async function GET(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const thesisId = Number(id);
  const sp = req.nextUrl.searchParams;
  const assetId = Number(sp.get("a"));
  const belief = sanitizeBelief(sp.get("b") ?? "");
  const download = sp.get("download") === "1";

  if (!Number.isInteger(thesisId) || thesisId <= 0) {
    return new Response("Thesis id must be a positive integer.", { status: 400 });
  }
  if (!Number.isInteger(assetId) || assetId <= 0) {
    return new Response("Add ?a=<assetId> to render a thesis card.", { status: 400 });
  }

  let bundle;
  try {
    bundle = await buildInspectBundle(assetId, thesisId);
  } catch {
    return new Response("Could not load live Centaur data for this thesis.", { status: 502 });
  }

  const thesis = bundle.selectedThesis?.summary ?? null;
  const asset = bundle.asset;
  if (!thesis) {
    return new Response("No live thesis card available for this id right now.", { status: 404 });
  }

  let positions: AssetPositionSummary | null = null;
  try {
    const posRes = await fetchOpenPositions([asset.id], 200);
    if (posRes) {
      positions = summarizePositions(asset.id, posRes.data.results ?? [], Boolean(posRes.data.meta?.hasMore));
    }
  } catch {
    positions = null;
  }

  const side = thesis.side === "short" ? "SHORT" : "LONG";
  const sideColor = thesis.side === "short" ? "#d23c50" : "#0a8f68";
  const signals = bundle.signals ?? {};
  const read = computeTradeRead({ signals, side: thesis.side, chaseLimitPct: 8 });
  const lead = bundle.backers?.[0] ?? null;
  const backersCount = bundle.selectedThesis?.detail?.backers?.total ?? thesis.backerCount ?? 0;
  const holdingCount = bundle.holdingCount;
  const wrongIf = (thesis.wrongIf ?? "").trim();
  const regime = bundle.regime?.regime ? REGIME_META[bundle.regime.regime] : null;
  const stats = bundle.selectedThesis?.summary?.status ?? thesis.status;

  const driftSub = read.avgEntry != null ? `Crowd avg entry ${fmtMoney(read.avgEntry)}` : "No open-entry reference";
  const leadSub = lead
    ? `Lead ${truncate(lead.traderName, 22)}${
        lead.winRate30d != null && lead.scored30d != null
          ? ` · ${lead.winRate30d.toFixed(1)}% 30D win · ${lead.scored30d} scored`
          : " · no 30D record"
      }`
    : "Backers of this live thesis";
  const posValue =
    positions && positions.totalOpen > 0 ? `${positions.openLongCount}L · ${positions.openShortCount}S` : "—";
  const posSub =
    positions && positions.totalOpen > 0
      ? `${positions.distinctHolders} distinct holders · avg ${positions.avgOpenReturnPct != null ? `${positions.avgOpenReturnPct.toFixed(1)}%` : "—"}`
      : "No open positions on Centaur's book";

  const footerLeft = `Paper only · crux-centaur.vercel.app/thesis/${thesis.id}`;
  const headers: Record<string, string> = {};
  if (download) {
    const safe = asset.symbol.replace(/[^A-Za-z0-9_-]/g, "").slice(0, 12) || "thesis";
    headers["content-disposition"] = `attachment; filename="crux-${safe}-${thesis.id}.png"`;
  }

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "42px 56px 32px 56px",
          background: "linear-gradient(135deg, #ffffff 0%, #f7f5ff 55%, #efecff 100%)",
          color: "#17142b",
          fontFamily: "sans-serif",
        }}
      >
        {/* Top row */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <CardLogo />
          <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              {regime ? <Pill label={regime.label} color={regime.color} /> : null}
              <Pill label={side} color={sideColor} filled />
            </div>
            <div style={{ display: "flex", fontSize: 12, color: "#6b6485", letterSpacing: 1.6, marginTop: 6 }}>
              {`LIVE CENTAUR API V2 · THESIS #${thesis.id} · ${String(stats).toUpperCase()}`}
            </div>
          </div>
        </div>

        {/* Main block */}
        <div style={{ display: "flex", flexDirection: "column", marginTop: 4 }}>
          <div style={{ display: "flex", alignItems: "baseline", gap: 16 }}>
            <div style={{ display: "flex", fontSize: 60, fontWeight: 800, letterSpacing: -1.5, lineHeight: 1 }}>
              {asset.symbol}
            </div>
            <div style={{ display: "flex", fontSize: 24, color: "#6b6485" }}>{truncate(asset.name, 34)}</div>
          </div>

          {belief ? (
            <div
              style={{
                display: "flex",
                fontSize: 19,
                fontWeight: 600,
                color: "#4f3ef0",
                background: "rgba(91,72,245,0.08)",
                borderRadius: 12,
                padding: "8px 14px",
                marginTop: 12,
                lineHeight: 1.3,
              }}
            >
              {`The take: “${truncate(belief, 96)}”`}
            </div>
          ) : null}

          <div style={{ display: "flex", fontSize: 27, fontWeight: 700, color: "#17142b", marginTop: 12, lineHeight: 1.25 }}>
            {truncate(thesis.title, 118)}
          </div>

          <div
            style={{
              display: "flex",
              fontSize: 17.5,
              color: wrongIf ? "#8f2a42" : "#6b6485",
              background: wrongIf ? "rgba(210,60,80,0.08)" : "rgba(23,20,43,0.05)",
              borderRadius: 14,
              padding: "11px 18px",
              marginTop: 12,
              lineHeight: 1.35,
            }}
          >
            {wrongIf
              ? `Invalidated if: ${truncate(wrongIf, 150)}`
              : "No written invalidation rule yet — CRUX needs one to track an exit."}
          </div>
        </div>

        {/* Three stat cells */}
        <div style={{ display: "flex", gap: 12, marginTop: 12 }}>
          <StatCell k="AM I LATE?" v={read.driftHeadline} vColor={DRIFT_COLOR[read.driftTone] ?? "#17142b"} sub={driftSub} />
          <StatCell
            k="WHO'S IN IT?"
            v={`${backersCount} backers${holdingCount != null ? ` · ${holdingCount} holding` : ""}`}
            vColor="#17142b"
            sub={leadSub}
          />
          <StatCell k="OPEN INTEREST" v={posValue} vColor="#4f3ef0" sub={posSub} />
        </div>

        {/* Footer */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: 12 }}>
          <div style={{ display: "flex", fontSize: 13, color: "#6b6485", letterSpacing: 0.6 }}>{footerLeft}</div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              padding: "8px 18px",
              borderRadius: 999,
              background: "#5b48f5",
              color: "#ffffff",
              fontSize: 14.5,
              fontWeight: 700,
            }}
          >
            Check it live on CRUX
          </div>
        </div>
      </div>
    ),
    { width: 1200, height: 630, headers },
  );
}
