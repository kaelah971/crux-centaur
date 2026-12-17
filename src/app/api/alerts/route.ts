import type { NextRequest } from "next/server";
import { sortedAlerts, telegramConfigured, unreadAlerts } from "@/lib/alerts";
import { jsonError } from "@/lib/http";
import { mutateState, readState } from "@/lib/store";
import type { AlertsResponse } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const state = await readState();
    const payload: AlertsResponse = {
      alerts: sortedAlerts(state, 30),
      unread: unreadAlerts(state),
      telegramConfigured: telegramConfigured(),
    };
    return Response.json(payload);
  } catch (err) {
    return jsonError(500, "ALERTS_READ_FAILED", err instanceof Error ? err.message : "Could not read alerts.");
  }
}

export async function POST(req: NextRequest) {
  let body: Record<string, unknown> = {};
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    body = {};
  }
  const action = typeof body.action === "string" ? body.action : "";
  if (action !== "read_all" && action !== "clear") {
    return jsonError(400, "INVALID_ACTION", "action must be 'read_all' or 'clear'.");
  }
  try {
    await mutateState((state) => {
      if (!Array.isArray(state.alerts)) state.alerts = [];
      if (action === "clear") {
        state.alerts = [];
      } else {
        state.alerts = state.alerts.map((a) => ({ ...a, read: true }));
      }
    });
    const state = await readState();
    const payload: AlertsResponse = {
      alerts: sortedAlerts(state, 30),
      unread: unreadAlerts(state),
      telegramConfigured: telegramConfigured(),
    };
    return Response.json(payload);
  } catch (err) {
    return jsonError(500, "ALERTS_WRITE_FAILED", err instanceof Error ? err.message : "Could not update alerts.");
  }
}
