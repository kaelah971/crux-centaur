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
    description:
      "Pre-trade permission check for copy-trading agents and humans. Wraps live Centaur theses, positioning and your guardrail presets. Paper tickets only — CRUX never places orders.",
    endpoint: "POST /api/guard",
    mcp: "POST /api/mcp (JSON-RPC 2.0 · tools: crux_check_trade, crux_list_tickets, crux_ticket_status)",
    body: {
      symbol: "BTC (or assetId: 1)",
      side: "long | short (optional; must match the live thesis side or CRUX blocks with SIDE_MISMATCH)",
      thesisId: "optional — otherwise the top live directional thesis on the asset is used",
      preset: "discipline | explorer | contrarian (default discipline)",
      policy: "optional custom GuardrailPolicy object (same shape as /portfolio?tab=rules)",
    },
    example:
      "curl -s -X POST https://crux-centaur.vercel.app/api/guard -H 'content-type: application/json' -d '{\"symbol\":\"BTC\",\"side\":\"long\",\"preset\":\"discipline\"}'",
  });
}

export async function POST(req: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return json({ error: { code: "INVALID_JSON", message: "Request body must be valid JSON." } }, 400);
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
