// Alerts: in-app notification centre + optional Telegram DM delivery.
// Alerts are stored on the shared store next to tickets/ledger so the bell in the shell,
// the Home "Today in your portfolio" panel and the decision log all read one real stream.

import "server-only";
import type { AlertKind, CruxAlert, StoreState } from "./types";

export const MAX_ALERTS = 60;

export function buildAlert(params: {
  kind: AlertKind;
  title: string;
  body: string;
  ticketId?: string | null;
  assetSymbol?: string | null;
  createdAt?: string;
}): CruxAlert {
  return {
    id: `alert_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 9)}`,
    createdAt: params.createdAt ?? new Date().toISOString(),
    kind: params.kind,
    ticketId: params.ticketId ?? null,
    assetSymbol: params.assetSymbol ?? null,
    title: params.title.slice(0, 140),
    body: params.body.slice(0, 600),
    read: false,
  };
}

/** Append an alert inside an existing mutateState callback. */
export function appendAlert(state: StoreState, alert: CruxAlert): void {
  if (!Array.isArray(state.alerts)) state.alerts = [];
  if (state.alerts.some((a) => a.id === alert.id)) return;
  state.alerts.unshift(alert);
  state.alerts = state.alerts.slice(0, MAX_ALERTS);
}

export function sortedAlerts(state: Pick<StoreState, "alerts">, limit = 30): CruxAlert[] {
  return [...(state.alerts ?? [])].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)).slice(0, limit);
}

export function unreadAlerts(state: Pick<StoreState, "alerts">): number {
  return (state.alerts ?? []).filter((a) => !a.read).length;
}

export function telegramConfigured(): boolean {
  return Boolean(
    (process.env.TELEGRAM_BOT_TOKEN ?? "").trim() && (process.env.TELEGRAM_CHAT_ID ?? "").trim(),
  );
}

/**
 * Fire-and-forget Telegram DM when TELEGRAM_BOT_TOKEN + TELEGRAM_CHAT_ID are configured.
 * Never throws and never blocks the ticket / webhook response.
 */
export function notifyTelegram(alert: CruxAlert): void {
  const token = (process.env.TELEGRAM_BOT_TOKEN ?? "").trim();
  const chatId = (process.env.TELEGRAM_CHAT_ID ?? "").trim();
  if (!token || !chatId) return;
  const text = `CRUX — ${alert.title}\n${alert.body}\n\nPaper portfolio only · crux-centaur.vercel.app`.slice(0, 3900);
  void fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ chat_id: chatId, text, disable_web_page_preview: true }),
    signal: AbortSignal.timeout(5000),
  }).catch(() => {});
}

export function notifyTelegramAll(alerts: CruxAlert[]): void {
  for (const alert of alerts) notifyTelegram(alert);
}
