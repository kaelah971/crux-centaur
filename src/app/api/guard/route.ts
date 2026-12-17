import type { NextRequest } from "next/server";
import { describeCentaurError } from "@/lib/centaur";
import { GuardInputError, runGuardCheck, type GuardCheckInput } from "@/lib/guard";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

const CORS_HEADERS: Record<string, string> = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, POST, OPTIONS",
  "access-control-allow-headers": "content-type, authorization",
};

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", ...CORS_HEADERS },
  });
}

export async function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

export async function GET() {
  return json({
    name: "CRUX Guard",
    tagline: "One belief in. One checked trade out.",
    description:
      "The permission layer for agentic social trades. Send a belief to get one recommended trade — side, asset, why, written invalidation rule and an APPROVED or BLOCKED rule check. Or send a symbol + side to check a specific trade. Reads live Centaur API v2 theses, positioning and guardrails. Paper portfolio only — CRUX never places orders.",
    endpoint: "POST /api/guard",
    modes: {
      "belief → recommended trade": {
        body: {
          belief: "One sentence, e.g. 'AI capex keeps running hot into 2027' (3–400 characters)",
          preset: "discipline | explorer | contrarian (default discipline)",
          policy: "optional custom GuardrailPolicy object (same shape as /portfolio?tab=rules)",
          markets: "optional context prior, e.g. [\"stocks\", \"crypto\"]",
          narratives: "optional context prior, e.g. [\"ai\", \"rates\"]",
        },
        returns:
          "mode='belief', recommendation { side, symbol, assetId, thesisId, title, why, invalidationRule, verdict, action, passedCount, totalRules, blockers }, verdict, allowed, rules, blockers, beliefMatch { score, strength, matchedTerms, matchedCount, evaluated, alternatives }, thesis, evidence, market, positions, note.",
        errors: {
          NO_BELIEF_MATCH: "404 — no live Centaur thesis fits that sentence. Nothing is invented.",
          AMBIGUOUS_INPUT: "422 — send belief OR symbol/side, not both.",
        },
      },
      "trade check": {
        body: {
          symbol: "BTC (or assetId: 1)",
          side: "long | short (optional; must match the live thesis side or CRUX blocks with SIDE_MISMATCH)",
          thesisId: "optional — otherwise the top live directional thesis on the asset is used",
          preset: "discipline | explorer | contrarian (default discipline)",
          policy: "optional custom GuardrailPolicy object",
        },
        returns:
          "Same verdict shape, with mode='check' and recommendation for the live thesis trade.",
      },
    },
    mcp: "POST /api/mcp (JSON-RPC 2.0 · tools: crux_recommend_trade, crux_check_trade, crux_list_tickets, crux_ticket_status)",
    examples: {
      recommend:
        "curl -s -X POST https://crux-centaur.vercel.app/api/guard -H 'content-type: application/json' -d '{\"belief\":\"AI capex keeps running hot into 2027\",\"preset\":\"discipline\"}'",
      check:
        "curl -s -X POST https://crux-centaur.vercel.app/api/guard -H 'content-type: application/json' -d '{\"symbol\":\"BTC\",\"side\":\"long\",\"preset\":\"discipline\"}'",
      mcp: "curl -s -X POST https://crux-centaur.vercel.app/api/mcp -H 'content-type: application/json' -d '{\"jsonrpc\":\"2.0\",\"id\":1,\"method\":\"tools/call\",\"params\":{\"name\":\"crux_recommend_trade\",\"arguments\":{\"belief\":\"AI capex keeps running hot into 2027\",\"preset\":\"discipline\"}}}'",
    },
  });
}

export async function POST(req: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return json({ error: { code: "INVALID_JSON", message: "Request body must be valid JSON." } }, 400);
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return json({ error: { code: "INVALID_BODY", message: "Request body must be a JSON object." } }, 400);
  }

  const beliefKeyPresent = Object.prototype.hasOwnProperty.call(body, "belief") && body.belief != null;
  if (beliefKeyPresent && typeof body.belief !== "string") {
    return json({ error: { code: "INVALID_INPUT", message: "belief must be a string." } }, 422);
  }

  const rawAssetId = body.assetId;
  const assetId =
    typeof rawAssetId === "number" && Number.isInteger(rawAssetId)
      ? rawAssetId
      : typeof rawAssetId === "string" && /^\d+$/.test(rawAssetId.trim())
        ? Number(rawAssetId.trim())
        : null;
  const input: GuardCheckInput = {
    assetId,
    symbol: typeof body.symbol === "string" ? body.symbol : typeof body.asset === "string" ? body.asset : null,
    thesisId:
      body.thesisId != null && Number.isInteger(Number(body.thesisId)) ? Number(body.thesisId) : null,
    side: typeof body.side === "string" ? body.side : null,
    preset: typeof body.preset === "string" ? body.preset : null,
    policy: body.policy && typeof body.policy === "object" ? body.policy : undefined,
    belief: beliefKeyPresent ? (body.belief as string) : null,
    markets: body.markets,
    narratives: body.narratives,
  };
  try {
    const result = await runGuardCheck(input);
    return json(result, 200);
  } catch (err) {
    if (err instanceof GuardInputError) {
      return json({ error: { code: err.code, message: err.message } }, err.status);
    }
    return json({ error: { code: "GUARD_ERROR", message: describeCentaurError(err) } }, 502);
  }
}
