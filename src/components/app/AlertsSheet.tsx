"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Bell,
  CheckCheck,
  Loader2,
  Radio,
  Send,
  ShieldAlert,
  Trash2,
} from "lucide-react";
import { Sheet } from "@/components/app/primitives";
import { cx } from "@/components/ui";
import { closeAlerts, useAlertsSheet } from "@/lib/ui-store";
import { plainCopy } from "@/lib/copy";
import { fmtUtcDateTime } from "@/lib/format";
import type { AlertsResponse, CruxAlert } from "@/lib/types";

function kindStyle(kind: CruxAlert["kind"]): { pill: string; icon: typeof Bell } {
  switch (kind) {
    case "KILL_SWITCH_FIRED":
      return { pill: "bg-[#ef4468]/10 text-[#c9304e]", icon: ShieldAlert };
    case "WARNING":
      return { pill: "bg-[#dd8b05]/15 text-[#9a6603]", icon: ShieldAlert };
    case "TICKET_ARMED":
      return { pill: "bg-[#5b48f5]/10 text-[#4f3ef0]", icon: Bell };
    case "TICKET_CLOSED":
      return { pill: "bg-[#17142b]/[0.06] text-[#5e5b71]", icon: CheckCheck };
    case "THESIS_ENDED":
    case "WEBHOOK":
      return { pill: "bg-[#0fa875]/12 text-[#0a8a63]", icon: Radio };
    default:
      return { pill: "bg-[#5b48f5]/10 text-[#4f3ef0]", icon: Bell };
  }
}

const KIND_LABEL: Record<string, string> = {
  KILL_SWITCH_FIRED: "Exit triggered",
  WARNING: "Review",
  TICKET_ARMED: "Position opened",
  TICKET_CLOSED: "Position closed",
  THESIS_ENDED: "Thesis ended",
  WEBHOOK: "Webhook",
};

export function AlertsSheet() {
  const open = useAlertsSheet();
  const [data, setData] = useState<AlertsResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/alerts", { cache: "no-store" });
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error?.message ?? `Request failed (HTTP ${res.status}).`);
      setData(json as AlertsResponse);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load alerts.");
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    const kick = window.setTimeout(() => {
      setLoading(true);
      void load().finally(() => setLoading(false));
    }, 0);
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, 25_000);
    return () => {
      window.clearTimeout(kick);
      window.clearInterval(id);
    };
  }, [open, load]);

  async function act(action: "read_all" | "clear") {
    setBusy(action);
    try {
      const res = await fetch("/api/alerts", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json) setData(json as AlertsResponse);
      else setError(json?.error?.message ?? "Could not update alerts.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update alerts.");
    } finally {
      setBusy(null);
    }
  }

  const alerts = data?.alerts ?? [];

  return (
    <Sheet
      open={open}
      onClose={closeAlerts}
      title="Alerts"
      subtitle="Exit triggers, review flags, new paper positions and signed Centaur webhook events."
      width="max-w-[560px]"
    >
      <div className="space-y-4">
        {/* Delivery channel */}
        <div
          className={cx(
            "flex flex-wrap items-center gap-3 rounded-[20px] border px-4 py-3",
            data?.telegramConfigured
              ? "border-[#bfe7d6] bg-[#eefbf5]"
              : "border-line bg-[#f8f7ff]",
          )}
        >
          <span
            className={cx(
              "flex h-9 w-9 shrink-0 items-center justify-center rounded-full",
              data?.telegramConfigured ? "bg-[#0fa875] text-white" : "bg-white text-[#5b48f5] border border-line",
            )}
          >
            <Send className="h-4 w-4" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="text-[13px] font-semibold text-fg">
              {data?.telegramConfigured ? "Telegram DMs are on" : "In-app alerts are live"}
            </div>
            <p className="mt-0.5 text-[11.5px] leading-relaxed text-mute">
              {data?.telegramConfigured
                ? "Every new alert is also sent to your TELEGRAM_CHAT_ID through the bot."
                : "Set TELEGRAM_BOT_TOKEN + TELEGRAM_CHAT_ID on the deployment to forward these alerts to Telegram too."}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-mute">
            {alerts.length} alert{alerts.length === 1 ? "" : "s"}
            {data ? ` · ${data.unread} unread` : ""}
          </span>
          <div className="ml-auto flex items-center gap-2">
            <button
              type="button"
              onClick={() => void act("read_all")}
              disabled={busy !== null || (data?.unread ?? 0) === 0}
              className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-3 py-1.5 text-[11.5px] font-medium text-fg transition hover:border-line2 disabled:opacity-50"
            >
              {busy === "read_all" ? <Loader2 className="h-3 w-3 animate-spin" /> : <CheckCheck className="h-3.5 w-3.5" />}
              Mark all read
            </button>
            <button
              type="button"
              onClick={() => void act("clear")}
              disabled={busy !== null || alerts.length === 0}
              className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-3 py-1.5 text-[11.5px] font-medium text-mute transition hover:border-line2 hover:text-fg disabled:opacity-50"
            >
              {busy === "clear" ? <Loader2 className="h-3 w-3 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
              Clear
            </button>
          </div>
        </div>

        {error && (
          <div className="rounded-[16px] bg-[#fff1f2] px-3.5 py-2.5 text-[12px] text-[#b8324f]">{error}</div>
        )}

        {loading && alerts.length === 0 ? (
          <div className="space-y-2">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-[74px] animate-pulse rounded-[18px] bg-panel2" />
            ))}
          </div>
        ) : alerts.length === 0 ? (
          <div className="rounded-[22px] border border-dashed border-line2 bg-panel px-5 py-8 text-center">
            <p className="font-display text-[16px] font-semibold text-fg">No alerts yet</p>
            <p className="mx-auto mt-1.5 max-w-sm text-[12.5px] leading-relaxed text-mute">
              Alerts appear when you open a paper position, when a live sync flags a review or
              triggers an exit, when you close a position, and when a signed Centaur webhook ends a
              thesis.
            </p>
          </div>
        ) : (
          <ul className="space-y-2">
            {alerts.map((a) => {
              const st = kindStyle(a.kind);
              const Icon = st.icon;
              return (
                <li
                  key={a.id}
                  className={cx(
                    "rounded-[18px] border px-3.5 py-3",
                    a.read ? "border-line bg-panel" : "border-[#d9d3f5] bg-white shadow-soft",
                  )}
                >
                  <div className="flex items-start gap-2.5">
                    <span className={cx("mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full", st.pill)}>
                      <Icon className="h-4 w-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className={cx("rounded-full px-2 py-0.5 font-mono text-[8.5px] font-bold uppercase leading-none tracking-[0.06em]", st.pill)}>
                          {KIND_LABEL[a.kind] ?? a.kind.replace(/_/g, " ").toLowerCase()}
                        </span>
                        {!a.read && <span className="h-1.5 w-1.5 rounded-full bg-[#5b48f5]" />}
                        <span className="font-mono text-[9.5px] text-mute">{fmtUtcDateTime(a.createdAt)}</span>
                      </div>
                      <div className="mt-1.5 text-[13px] font-semibold leading-snug text-fg">{plainCopy(a.title)}</div>
                      <p className="mt-0.5 text-[12px] leading-relaxed text-mute">{plainCopy(a.body)}</p>
                      {a.ticketId ? (
                        <Link
                          href={`/portfolio?tab=paper`}
                          onClick={closeAlerts}
                          className="mt-1.5 inline-flex items-center gap-1 text-[11.5px] font-semibold text-[#5b48f5] hover:underline"
                        >
                          Open paper portfolio <ArrowUpRight className="h-3 w-3" />
                        </Link>
                      ) : null}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </Sheet>
  );
}
