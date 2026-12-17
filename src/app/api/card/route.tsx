import type { NextRequest } from "next/server";
import { ImageResponse } from "next/og";
import { buildInspectBundle } from "@/lib/hydrate";
import {
  evaluatePolicyGate,
  GUARDRAIL_PRESETS,
  policyForPreset,
  sanitizePolicy,
  type PolicyPresetId,
} from "@/lib/policy-engine";
import { fmtPct, signed, truncate } from "@/lib/format";

export const dynamic = "force-dynamic";

const REGIME_LABEL: Record<string, string> = {
  EXIT_LIQUIDITY_TRAP: "CROWDED TRADE",
  STEALTH_ALPHA: "STEALTH ALPHA",
  CROWDED_MOMENTUM: "CROWDED MOMENTUM",
  NEUTRAL_DISCOVERY: "NEUTRAL DISCOVERY",
};

const REGIME_COLOR: Record<string, string> = {
  EXIT_LIQUIDITY_TRAP: "#d23c50",
  STEALTH_ALPHA: "#0a7f5c",
  CROWDED_MOMENTUM: "#a86b08",
  NEUTRAL_DISCOVERY: "#6b6485",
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
        <div style={{ fontSize: 26, fontWeight: 700, letterSpacing: 4, color: "#17142b" }}>CRUX</div>
        <div style={{ fontSize: 12, letterSpacing: 3, color: "#6b6485" }}>PERMISSION LAYER FOR AGENTIC SOCIAL TRADES</div>
      </div>
    </div>
  );
}

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const assetId = Number(sp.get("assetId"));
  const thesisRaw = sp.get("thesisId");
  const thesisId = thesisRaw && Number(thesisRaw) > 0 ? Number(thesisRaw) : null;
  const presetRaw = sp.get("preset") ?? "discipline";
  const presetId: PolicyPresetId =
    presetRaw === "explorer" || presetRaw === "contrarian" ? presetRaw : "discipline";

  if (!Number.isInteger(assetId) || assetId <= 0) {
    return new Response("assetId must be a positive integer", { status: 400 });
  }

  let bundle;
  try {
    bundle = await buildInspectBundle(assetId, thesisId);
  } catch {
    return new Response("Could not build the verdict card from live Centaur data.", { status: 502 });
  }

  const { asset, regime, signals, selectedThesis, evidence } = bundle;
  const thesis = selectedThesis?.summary ?? null;
  const basePolicy = policyForPreset(presetId);
  const numeric = (key: string, fallback: number) => {
    if (!sp.has(key)) return fallback;
    const n = Number(sp.get(key));
    return Number.isFinite(n) ? n : fallback;
  };
  const bool = (key: string, fallback: boolean) => {
    if (!sp.has(key)) return fallback;
    return sp.get(key) === "1";
  };
  const custom = ["sample", "win", "drift", "trap", "wrongif", "live", "sharpe"].some((k) => sp.has(k));
  const policy = sanitizePolicy({
    ...basePolicy,
    minSampleSize: numeric("sample", basePolicy.minSampleSize),
    minWinRatePct: numeric("win", basePolicy.minWinRatePct),
    maxEntryDriftPct: numeric("drift", basePolicy.maxEntryDriftPct),
    blockExitLiquidityTraps: bool("trap", basePolicy.blockExitLiquidityTraps),
    requireWrongIfTrigger: bool("wrongif", basePolicy.requireWrongIfTrigger),
    requireLiveThesis: bool("live", basePolicy.requireLiveThesis),
    minSharpeRatio: sp.has("sharpe") ? numeric("sharpe", basePolicy.minSharpeRatio ?? 0.5) : basePolicy.minSharpeRatio,
  });
  const gate = evidence ? evaluatePolicyGate({ evidence, policy }) : null;
  const approved = gate?.verdict === "APPROVED";
  const verdictColor = approved ? "#0a7f5c" : "#d23c50";
  const regimeColor = REGIME_COLOR[regime.regime] ?? "#6b6485";
  const presetLabel = custom
    ? "custom"
    : (GUARDRAIL_PRESETS.find((p) => p.id === presetId)?.label ?? "Discipline");

  const cf = signals.crowdFade;
  const sm = signals.smartMoney;
  let metricLine = regime.headline;
  if (sm) {
    metricLine = `Leaders ${sm.smart.longs}L / ${sm.smart.shorts}S (${sm.smart.eligibleCount} eligible)  Â·  Crowd ${sm.crowd.longs}L / ${sm.crowd.shorts}S (${sm.crowd.eligibleCount} eligible)  Â·  gap ${sm.gap.toFixed(2)} pts`;
  } else if (cf) {
    metricLine = `Crowd ${cf.direction} Â· ${cf.traderCount} traders Â· net ${signed(cf.net, 0)} Â· fade ${cf.fadeDirection} Â· open return ${fmtPct(cf.openReturnPercent)}`;
  }

  const wrongIf = thesis?.wrongIf?.trim() ?? "";
  const blockersLine = gate && !approved
    ? `Blocked by: ${gate.blockers.map((b) => b.label).join(" Â· ")}`
    : gate
      ? `${gate.passedCount}/${gate.totalRules} guardrails passed Â· invalidation rule on file`
      : "No live thesis with an invalidation rule â€” nothing to track";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "50px 60px 44px 60px",
          background: "linear-gradient(135deg, #ffffff 0%, #f7f5ff 55%, #f1efff 100%)",
          color: "#17142b",
          fontFamily: "sans-serif",
        }}
      >
        {/* top row */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <CardLogo />
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div style={{ width: 10, height: 10, borderRadius: 99, background: "#0a7f5c" }} />
            <div style={{ fontSize: 14, letterSpacing: 2, color: "#6b6485" }}>LIVE CENTAUR API v2</div>
          </div>
        </div>

        {/* regime + asset */}
        <div style={{ display: "flex", flexDirection: "column", marginTop: 8 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                padding: "6px 14px",
                borderRadius: 8,
                border: `1px solid ${regimeColor}`,
                background: `${regimeColor}1a`,
                color: regimeColor,
                fontSize: 16,
                fontWeight: 700,
                letterSpacing: 2,
              }}
            >
              {REGIME_LABEL[regime.regime] ?? regime.regime}
            </div>
            {regime.trapSide ? (
              <div style={{ display: "flex", fontSize: 16, letterSpacing: 1.5, color: "#6b6485" }}>
                {`CROWDED SIDE: ${regime.trapSide.toUpperCase()} Â· THESIS: ${(thesis?.side ?? "none").toUpperCase()}`}
              </div>
            ) : null}
          </div>

          <div style={{ display: "flex", alignItems: "baseline", gap: 18, marginTop: 14 }}>
            <div style={{ fontSize: 68, fontWeight: 800, letterSpacing: -1, color: "#17142b", lineHeight: 1 }}>
              {asset.symbol}
            </div>
            <div style={{ fontSize: 28, color: "#6b6485" }}>{truncate(asset.name, 42)}</div>
          </div>

          <div style={{ fontSize: 21, color: "#3d3659", marginTop: 12, lineHeight: 1.35 }}>
            {truncate(metricLine, 150)}
          </div>

          {thesis ? (
            <div style={{ display: "flex", flexDirection: "column", marginTop: 14 }}>
              <div style={{ fontSize: 22, fontWeight: 600, color: "#17142b", lineHeight: 1.3 }}>
                {truncate(thesis.title, 112)}
              </div>
              {wrongIf ? (
                <div style={{ display: "flex", fontSize: 17, color: "#a8283c", marginTop: 8, lineHeight: 1.35 }}>
                  {`Invalidation rule: ${truncate(wrongIf, 116)}`}
                </div>
              ) : null}
            </div>
          ) : (
            <div style={{ fontSize: 20, color: "#6b6485", marginTop: 14 }}>
              No live structured thesis on this asset right now.
            </div>
          )}
        </div>

        {/* verdict bar */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            marginTop: 12,
            padding: "18px 22px",
            borderRadius: 16,
            border: `1px solid ${verdictColor}`,
            background: `${verdictColor}14`,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <div style={{ display: "flex", alignItems: "baseline", gap: 14 }}>
              <div style={{ fontSize: 30, fontWeight: 800, letterSpacing: 1, color: verdictColor }}>
                {gate ? (approved ? "GATE: APPROVED" : "GATE: BLOCKED") : "GATE: UNAVAILABLE"}
              </div>
              <div style={{ display: "flex", fontSize: 17, color: "#3d3659" }}>
                {`under ${presetLabel} policy`}
              </div>
            </div>
            <div style={{ fontSize: 15, color: "#6b6485", letterSpacing: 1 }}>
              crux-centaur.vercel.app
            </div>
          </div>
          <div style={{ display: "flex", fontSize: 18, color: "#3d3659", marginTop: 8, lineHeight: 1.35 }}>
            {truncate(blockersLine, 128)}
          </div>
        </div>
      </div>
    ),
    { width: 1200, height: 630 },
  );
}
