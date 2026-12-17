import { ImageResponse } from "next/og";
import { plainCopy } from "@/lib/copy";
import { fmtUtcDateTime, signed, truncate } from "@/lib/format";
import { readState } from "@/lib/store";
import type { LedgerActionType, ProofLedgerEntry } from "@/lib/types";

export const dynamic = "force-dynamic";

const ACTION: Record<LedgerActionType, { label: string; color: string }> = {
  TRAP_BLOCKED: { label: "TRADE BLOCKED", color: "#d23c50" },
  TICKET_APPROVED: { label: "THESIS APPROVED", color: "#0a8f68" },
  CONTRARIAN_OVERRIDE: { label: "OVERRIDE LOGGED", color: "#b87812" },
  KILL_SWITCH_FIRED: { label: "EXIT TRIGGERED", color: "#d23c50" },
  TICKET_CLOSED: { label: "POSITION CLOSED", color: "#6b6485" },
};

function ReceiptLogo() {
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

function Stat({ k, v }: { k: string; v: string }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", minWidth: 160 }}>
      <div style={{ display: "flex", fontSize: 12, letterSpacing: 1.5, color: "#6b6485", textTransform: "uppercase" }}>
        {k}
      </div>
      <div style={{ display: "flex", fontSize: 22, fontWeight: 700, color: "#17142b", marginTop: 2 }}>{v}</div>
    </div>
  );
}

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  let entry: ProofLedgerEntry | undefined;
  try {
    const state = await readState();
    entry = state.ledger.find((e) => e.id === id || e.id.startsWith(id));
  } catch {
    entry = undefined;
  }
  if (!entry) return new Response("Record not found", { status: 404 });

  const action = ACTION[entry.actionType] ?? { label: entry.actionType, color: "#5b48f5" };
  const s = entry.evidenceSnapshot;
  const passed = entry.ruleResults.filter((r) => r.passed).length;
  const wrongIfLine = s.wrongIf ? `Invalidation rule: ${truncate(s.wrongIf, 150)}` : "";
  const requestLine = entry.centaurRequestId ? ` · Centaur req ${entry.centaurRequestId.slice(0, 8)}` : "";
  const footerLeft = `Record ${entry.id.slice(0, 8)}${requestLine} · Paper only`;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "44px 54px 36px 54px",
          background: "linear-gradient(135deg, #ffffff 0%, #f7f5ff 55%, #f1efff 100%)",
          color: "#17142b",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <ReceiptLogo />
          <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end" }}>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                padding: "6px 16px",
                borderRadius: 999,
                background: `${action.color}18`,
                border: `1px solid ${action.color}`,
                color: action.color,
                fontSize: 17,
                fontWeight: 700,
                letterSpacing: 1.5,
              }}
            >
              {action.label}
            </div>
            <div style={{ display: "flex", fontSize: 13, color: "#6b6485", marginTop: 6 }}>
              {fmtUtcDateTime(entry.timestamp)}
            </div>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", marginTop: 10 }}>
          <div style={{ display: "flex", alignItems: "baseline", gap: 16 }}>
            <div style={{ display: "flex", fontSize: 64, fontWeight: 800, letterSpacing: -1, lineHeight: 1 }}>
              {entry.assetSymbol}
            </div>
            <div
              style={{
                display: "flex",
                fontSize: 20,
                fontWeight: 700,
                color: entry.direction === "LONG" ? "#0a8f68" : "#d23c50",
                letterSpacing: 1.5,
              }}
            >
              {entry.direction}
            </div>
            {entry.thesisId != null ? (
              <div style={{ display: "flex", fontSize: 17, color: "#6b6485" }}>thesis #{entry.thesisId}</div>
            ) : null}
          </div>
          <div style={{ display: "flex", fontSize: 21, color: "#3d3659", marginTop: 10, lineHeight: 1.35 }}>
            {truncate(plainCopy(entry.summary), 180)}
          </div>
        </div>

        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "14px 34px",
            padding: "16px 20px",
            borderRadius: 18,
            background: "rgba(255,255,255,0.8)",
            border: "1px solid #e2dcfa",
          }}
        >
          <Stat k="Win rate 30D" v={s.winRatePct != null ? `${s.winRatePct.toFixed(1)}%` : "—"} />
          <Stat k="Scored sample" v={s.sampleSize != null ? `${s.sampleSize} positions` : "—"} />
          <Stat
            k="Backers"
            v={
              s.backerCount != null
                ? `${s.backerCount}${s.holdingCount != null ? ` · ${s.holdingCount} holding` : ""}`
                : "—"
            }
          />
          <Stat k="Entry drift" v={s.entryDriftPct != null ? `${signed(s.entryDriftPct)}%` : "No reference"} />
          <Stat k="Crowd side" v={s.crowdDirection ? s.crowdDirection.toUpperCase() : "—"} />
          <Stat
            k="Rules"
            v={entry.ruleResults.length > 0 ? `${passed}/${entry.ruleResults.length} passed` : "—"}
          />
        </div>

        {s.wrongIf ? (
          <div
            style={{
              display: "flex",
              fontSize: 18,
              color: "#8f2a42",
              background: "rgba(210,60,80,0.08)",
              borderRadius: 14,
              padding: "12px 18px",
              marginTop: 8,
              lineHeight: 1.35,
            }}
          >
            {wrongIfLine}
          </div>
        ) : null}

        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: 8 }}>
          <div style={{ display: "flex", fontSize: 13, color: "#6b6485", letterSpacing: 1 }}>{footerLeft}</div>
          <div style={{ display: "flex", fontSize: 15, color: "#5b48f5", fontWeight: 700 }}>
            crux-centaur.vercel.app
          </div>
        </div>
      </div>
    ),
    { width: 1200, height: 630 },
  );
}
