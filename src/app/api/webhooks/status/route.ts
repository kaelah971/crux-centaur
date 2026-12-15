import { getWebhookStatus } from "@/lib/webhook-status";

export const dynamic = "force-dynamic";

export async function GET() {
  const status = await getWebhookStatus();
  return Response.json(status);
}
