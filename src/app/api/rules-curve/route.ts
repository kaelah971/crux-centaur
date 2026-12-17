import { jsonError } from "@/lib/http";
import { buildRulesCurve } from "@/lib/rules-curve";

export const dynamic = "force-dynamic";
export const maxDuration = 45;

export async function GET() {
  try {
    const data = await buildRulesCurve();
    return Response.json(data);
  } catch (err) {
    return jsonError(
      500,
      "RULES_CURVE_FAILED",
      err instanceof Error ? err.message : "Could not build the CRUX Rules Curve.",
    );
  }
}
