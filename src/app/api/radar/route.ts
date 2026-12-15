import { describeCentaurError } from "@/lib/centaur";
import { buildRadarData } from "@/lib/hydrate";
import { jsonError } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const data = await buildRadarData();
    return Response.json(data);
  } catch (err) {
    return jsonError(502, "RADAR_FAILED", describeCentaurError(err));
  }
}
