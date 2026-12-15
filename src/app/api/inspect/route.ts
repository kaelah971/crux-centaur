import type { NextRequest } from "next/server";
import { describeCentaurError } from "@/lib/centaur";
import { buildInspectBundle } from "@/lib/hydrate";
import { jsonError } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const assetId = Number(sp.get("assetId"));
  if (!Number.isInteger(assetId) || assetId <= 0) {
    return jsonError(400, "INVALID_ASSET_ID", "assetId must be a positive integer.");
  }
  const thesisRaw = sp.get("thesisId");
  const thesisId = thesisRaw ? Number(thesisRaw) : null;
  if (thesisRaw && (!Number.isInteger(thesisId) || (thesisId as number) <= 0)) {
    return jsonError(400, "INVALID_THESIS_ID", "thesisId must be a positive integer.");
  }
  try {
    const bundle = await buildInspectBundle(assetId, thesisId);
    return Response.json(bundle);
  } catch (err) {
    return jsonError(502, "INSPECT_FAILED", describeCentaurError(err));
  }
}
