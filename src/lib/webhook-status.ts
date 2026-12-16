import "server-only";
import { CentaurApiError, centaurGet, describeCentaurError } from "./centaur";
import { readState } from "./store";
import type { WebhookEndpointInfo, WebhookStatus } from "./types";

function normalizeEndpoints(data: unknown): WebhookEndpointInfo[] {
  const raw = (data && typeof data === "object" ? data : {}) as Record<string, unknown>;
  const list = Array.isArray(data)
    ? data
    : Array.isArray(raw.results)
      ? raw.results
      : Array.isArray(raw.endpoints)
        ? raw.endpoints
        : [];
  return list
    .map((item): WebhookEndpointInfo | null => {
      if (!item || typeof item !== "object") return null;
      const r = item as Record<string, unknown>;
      if (typeof r.id !== "string" || typeof r.url !== "string") return null;
      return {
        id: r.id,
        url: r.url,
        description: typeof r.description === "string" ? r.description : null,
        status: typeof r.status === "string" ? r.status : "unknown",
        eventTypes: Array.isArray(r.eventTypes) ? r.eventTypes.map(String) : [],
        payloadSchemaVersion:
          typeof r.payloadSchemaVersion === "number" ? r.payloadSchemaVersion : null,
        createdAt: typeof r.createdAt === "string" ? r.createdAt : null,
      };
    })
    .filter((x): x is WebhookEndpointInfo => x !== null);
}

export async function getWebhookStatus(): Promise<WebhookStatus> {
  let state: Awaited<ReturnType<typeof readState>> | null = null;
  try {
    state = await readState();
  } catch {
    state = null;
  }
  const events = [...(state?.webhookEvents ?? [])]
    .sort((a, b) => (a.receivedAt < b.receivedAt ? 1 : -1))
    .slice(0, 10);
  const receiverConfigured = Boolean((process.env.CENTAUR_WEBHOOK_SECRET ?? "").trim());

  try {
    const res = await centaurGet<unknown>("/webhooks", {}, { ttlMs: 15_000 });
    const endpoints = normalizeEndpoints(res.data);
    return {
      available: true,
      code: null,
      message:
        endpoints.length > 0
          ? `Webhook management is enabled — ${endpoints.length} endpoint${
              endpoints.length === 1 ? "" : "s"
            } registered with Centaur.`
          : "Webhook management is enabled, but no endpoint is registered yet.",
      receiverConfigured,
      endpoints,
      events,
    };
  } catch (err) {
    const apiErr = err instanceof CentaurApiError ? err : null;
    const status = apiErr?.status ?? 0;
    const code = apiErr?.code ?? "ERROR";
    const message =
      status === 403 && (code === "FORBIDDEN" || code === "PARTNER_REQUIRED")
        ? "Webhooks are locked for this API key — webhooks.manage requires an active Centaur partner account. Live Sync uses REST polling instead."
        : describeCentaurError(err);
    return { available: false, code, message, receiverConfigured, endpoints: [], events };
  }
}
