"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {
  BarChart3,
  Bell,
  CandlestickChart,
  Check,
  ChevronDown,
  Crosshair,
  ExternalLink,
  GitBranch,
  House,
  LoaderCircle,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Search,
  Settings2,
  Sparkles,
  TrendingUp,
  X,
} from "lucide-react";
import {
  reopenOnboarding,
  useAppState,
} from "@/lib/app-store";
import { buildChecklist } from "@/lib/checklist";
import { rulesLabel, rulesSummary, useRules } from "@/lib/rules-store";
import { dismissToast, useToasts } from "@/lib/toast-store";
import { openAlerts, openNewThesis, openXConnect, useAlertsSheet } from "@/lib/ui-store";
import type { LedgerStats } from "@/lib/types";
import { LogoMark, cx } from "./ui";
import { Avatar, Sheet, XGlyph } from "./app/primitives";
import { AlertsSheet } from "./app/AlertsSheet";
import { NewThesisSheet } from "./app/NewThesisSheet";
import { XConnectSheet } from "./app/XConnect";
import { Onboarding } from "./app/Onboarding";

type NavKey = "home" | "theses" | "search" | "terminal" | "portfolio" | "holdings" | "replay";

interface NavItem {
  key: NavKey;
  href: string;
  label: string;
  sub: string;
  icon: typeof House;
}

const NAV: NavItem[] = [
  { key: "home", href: "/app", label: "Home", sub: "Market pulse & theses", icon: House },
  { key: "theses", href: "/theses", label: "Theses", sub: "Discover, create, follow", icon: Sparkles },
  { key: "search", href: "/search", label: "Search", sub: "Assets, theses, traders", icon: Search },
  { key: "terminal", href: "/terminal", label: "Terminal", sub: "Signals, thesis, gate", icon: CandlestickChart },
  { key: "portfolio", href: "/portfolio", label: "Portfolio", sub: "Paper portfolio & decision log", icon: BarChart3 },
];

const HOLDINGS_NAV: NavItem = {
  key: "holdings",
  href: "/portfolio?tab=holdings",
  label: "Holdings",
  sub: "Why do I still hold this?",
  icon: Crosshair,
};

const REPLAY_NAV: NavItem = {
  key: "replay",
  href: "/app?tab=replay",
  label: "Trader replay",
  sub: "What if you followed every call?",
  icon: TrendingUp,
};

// Desktop sidebar adds Holdings and Trader replay as first-class stops; the mobile bottom
// bar keeps five tabs and reaches both through Portfolio, the profile menu and Home.
const SIDEBAR_NAV: NavItem[] = [...NAV, HOLDINGS_NAV, REPLAY_NAV];

const SECTION_TITLE: Record<NavKey, string> = {
  home: "Home",
  theses: "Theses",
  search: "Search",
  terminal: "Terminal",
  portfolio: "Portfolio",
  holdings: "Holdings",
  replay: "Trader replay",
};

function activeKeyFor(pathname: string, tab = ""): NavKey {
  if (pathname.startsWith("/theses")) return "theses";
  if (pathname.startsWith("/search")) return "search";
  if (pathname.startsWith("/terminal") || pathname.startsWith("/radar")) return "terminal";
  const normalizedTab = tab.toLowerCase();
  if (pathname.startsWith("/app") && normalizedTab === "replay") return "replay";
  if (
    pathname.startsWith("/portfolio") ||
    pathname.startsWith("/watchbook") ||
    pathname.startsWith("/ledger")
  ) {
    if (pathname.startsWith("/portfolio")) {
      if (normalizedTab === "holdings") return "holdings";
      if (normalizedTab === "replay") return "replay";
    }
    return "portfolio";
  }
  return "home";
}

function BootScreen() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#f6f5fb]">
      <div className="flex flex-col items-center gap-4">
        <span className="flex h-12 w-12 items-center justify-center rounded-[16px] border border-[#d9d3f5] bg-[#f0edff] text-[#5b48f5]">
          <LogoMark className="h-5 w-5" />
        </span>
        <span className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.18em] text-mute">
          <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> Loading CRUX
        </span>
      </div>
    </div>
  );
}

/* --------------------------------- toaster -------------------------------- */

function Toaster() {
  const toasts = useToasts();
  if (toasts.length === 0) return null;
  return (
    <div
      className="pointer-events-none fixed inset-x-0 bottom-[104px] z-[90] flex flex-col items-center gap-2 px-4 lg:bottom-7"
      aria-live="polite"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          className="animate-fade-up pointer-events-auto flex w-full max-w-[420px] items-center gap-3 overflow-hidden rounded-[18px] border border-line2 bg-[#ffffff]/95 px-4 py-3 shadow-[0_24px_60px_rgba(0,0,0,0.6)] backdrop-blur-xl"
        >
          <span
            className={cx(
              "h-2 w-2 shrink-0 rounded-full",
              t.tone === "ok" ? "bg-[#6fd6a7]" : t.tone === "warn" ? "bg-[#d18a12]" : "bg-[#5b48f5]",
            )}
          />
          <div className="min-w-0 flex-1">
            <div className="text-[13px] font-medium leading-snug text-fg">{t.message}</div>
            {t.detail && (
              <div className="mt-0.5 text-[11.5px] leading-snug text-mute">{t.detail}</div>
            )}
          </div>
          <button
            type="button"
            onClick={() => dismissToast(t.id)}
            aria-label="Dismiss notification"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-mute transition hover:bg-panel2 hover:text-fg"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}

/* ------------------------------ profile menu ------------------------------ */

function ProfileMenuSheet({
  open,
  onClose,
  stats,
}: {
  open: boolean;
  onClose: () => void;
  stats: LedgerStats;
}) {
  const app = useAppState();
  const rules = useRules();
  const profile = app.profile;
  const checklist = buildChecklist({
    hasX: Boolean(profile.handle),
    createdCount: app.created.length,
    ticketsArmed: stats.ticketsArmed,
    activeTickets: stats.activeTickets,
    rulesStored: rules.stored,
  });
  const checklistDone = checklist.doneCount;

  const rowCls =
    "flex w-full items-center gap-3 rounded-[16px] px-3 py-3 text-left text-[13.5px] font-medium text-fg transition hover:bg-panel2";

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Your CRUX"
      subtitle="Your interests, rules and saves on this device."
    >
      <div className="space-y-4">
        <div className="rounded-[24px] border border-line bg-panel p-4">
          <div className="flex items-start gap-3.5">
            <Avatar src={profile.avatarUrl} name={profile.name || "Explorer"} size={54} />
            <div className="min-w-0 flex-1">
              <div className="truncate font-display text-[18px] font-semibold tracking-tight text-fg">
                {profile.name || "Explorer"}
              </div>
              <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[12.5px] text-mute">
                {profile.handle ? (
                  <>
                    <span className="inline-flex items-center gap-1">
                      <XGlyph className="h-3 w-3" /> @{profile.handle}
                    </span>
                    <span className="text-mute/40">·</span>
                    <span>Connected via Centaur</span>
                  </>
                ) : (
                  <span>Local profile · X not connected</span>
                )}
              </div>
              <p className="mt-2 text-[12px] leading-relaxed text-mute">
                {profile.mode === "tuned"
                  ? `Tuned to ${profile.markets.length + profile.narratives.length} interest${
                      profile.markets.length + profile.narratives.length === 1 ? "" : "s"
                    } · ${rulesLabel(rules.presetId)} rules`
                  : `Neutral feed · ${rulesLabel(rules.presetId)} rules`}
              </p>
            </div>
          </div>
          <div className="mt-4 grid grid-cols-4 gap-1.5">
            {[
              { label: "Saved", value: app.savedThesisIds.length },
              { label: "Following", value: app.followedThesisIds.length },
              { label: "Created", value: app.created.length },
              { label: "Tracking", value: stats.activeTickets },
            ].map((s) => (
              <div key={s.label} className="rounded-[14px] border border-line bg-[#f4f2fc] px-2 py-2 text-center">
                <div className="font-display text-[17px] font-semibold leading-none text-fg">
                  {s.value}
                </div>
                <div className="mt-1 font-mono text-[8.5px] uppercase tracking-[0.1em] text-mute">
                  {s.label}
                </div>
              </div>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            onClose();
            openXConnect("profile");
          }}
          className="flex w-full items-center justify-between gap-3 rounded-[20px] border border-[#d9d3f5] bg-[#f0edff] px-4 py-3.5 text-left transition hover:border-[#b9aff0]"
        >
          <span className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#5b48f5] text-white">
              <XGlyph className="h-4 w-4" />
            </span>
            <span>
              <span className="block text-[13.5px] font-semibold text-fg">
                {profile.handle ? "Switch connected X account" : "Connect your X"}
              </span>
              <span className="mt-0.5 block text-[11.5px] text-mute">
                Follow live theses backed by tracked X accounts
              </span>
            </span>
          </span>
          <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#5b48f5]">
            {profile.handle ? "switch" : "connect"}
          </span>
        </button>

        <div className="overflow-hidden rounded-[20px] border border-line bg-panel">
          <button
            type="button"
            onClick={() => {
              onClose();
              openNewThesis();
            }}
            className={rowCls}
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-panel2 text-[#5b48f5]">
              <Plus className="h-4 w-4" />
            </span>
            State a belief
            <span className="ml-auto font-mono text-[10px] text-mute">map to thesis</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              reopenOnboarding();
            }}
            className={cx(rowCls, "border-t border-line")}
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-panel2 text-[#5b48f5]">
              <Settings2 className="h-4 w-4" />
            </span>
            Retune interests &amp; belief
            <span className="ml-auto font-mono text-[10px] text-mute">replay set-up</span>
          </button>
          <Link
            href="/portfolio?tab=holdings"
            onClick={onClose}
            className={cx(rowCls, "border-t border-line")}
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-panel2 text-[#5b48f5]">
              <Crosshair className="h-4 w-4" />
            </span>
            Holdings check
            <span className="ml-auto font-mono text-[10px] text-mute">why hold?</span>
          </Link>
          <Link
            href="/app?tab=replay"
            onClick={onClose}
            className={cx(rowCls, "border-t border-line")}
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-panel2 text-[#5b48f5]">
              <TrendingUp className="h-4 w-4" />
            </span>
            Trader replay
            <span className="ml-auto font-mono text-[10px] text-mute">follow calls</span>
          </Link>
          <Link
            href="/portfolio?tab=rules"
            onClick={onClose}
            className={cx(rowCls, "border-t border-line")}
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-panel2 text-[#5b48f5]">
              <Check className="h-4 w-4" />
            </span>
            Rules &amp; guardrails
            <span className="ml-auto font-mono text-[10px] text-mute">
              {rulesLabel(rules.presetId)}
            </span>
          </Link>
          <Link
            href="/portfolio?tab=ledger"
            onClick={onClose}
            className={cx(rowCls, "border-t border-line")}
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-panel2 text-[#5b48f5]">
              <GitBranch className="h-4 w-4" />
            </span>
            Decision log &amp; ended theses
            <span className="ml-auto font-mono text-[10px] text-mute">
              {stats.trapsBlocked + stats.ticketsArmed + stats.overrides}{" "}
              {stats.trapsBlocked + stats.ticketsArmed + stats.overrides === 1 ? "record" : "records"}
            </span>
          </Link>
        </div>

        <div className="flex items-center justify-between gap-3 px-1 text-[11.5px] text-mute">
          <span>Set-up {Math.min(checklist.total, checklistDone)} of {checklist.total} complete</span>
          <a
            href="https://github.com/kaelah971/crux-centaur"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 font-medium text-dim transition hover:text-fg"
          >
            <GitBranch className="h-3.5 w-3.5" /> Source <ExternalLink className="h-3 w-3" />
          </a>
        </div>
        <p className="rounded-[16px] border border-line bg-panel/60 px-4 py-3 text-[11.5px] leading-relaxed text-mute">
          Paper portfolio only. Rules: {rulesSummary(rules.policy)}.
        </p>
      </div>
    </Sheet>
  );
}

/* --------------------------------- shell --------------------------------- */

export function AppShell({
  stats,
  children,
}: {
  stats: LedgerStats;
  children: ReactNode;
}) {
  const pathname = usePathname() ?? "";
  const searchParams = useSearchParams();
  const active = activeKeyFor(pathname, searchParams.get("tab") ?? "");
  const app = useAppState();
  const rules = useRules();
  const alertsOpen = useAlertsSheet();
  const [collapsed, setCollapsed] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [unreadAlerts, setUnreadAlerts] = useState(0);

  // Poll the unread alert count while the shell is mounted (and refresh when the alerts sheet closes).
  useEffect(() => {
    let alive = true;
    const load = () => {
      fetch("/api/alerts", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((j) => {
          if (alive && j && typeof j.unread === "number") setUnreadAlerts(j.unread);
        })
        .catch(() => {});
    };
    load();
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") load();
    }, 40_000);
    return () => {
      alive = false;
      window.clearInterval(id);
    };
  }, [alertsOpen]);

  // Wait for localStorage before deciding between onboarding and the app.
  if (!app.hydrated) return <BootScreen />;
  if (!app.profile.onboarded) return <Onboarding />;

  const profile = app.profile;
  const presetLabel = rulesLabel(rules.presetId);
  const portfolioBadge = stats.activeTickets > 0 ? stats.activeTickets : null;
  const bottomActive: NavKey =
    pathname.startsWith("/app") && active === "replay"
      ? "home"
      : active === "replay" || active === "holdings"
        ? "portfolio"
        : active;

  return (
    <div className="crux-app min-h-screen lg:flex">
      {/* ---------------------------- Desktop sidebar ---------------------------- */}
      <aside
        className={cx(
          "sticky top-0 z-40 hidden h-screen shrink-0 flex-col border-r border-line bg-[#ffffff] transition-[width] duration-300 lg:flex",
          collapsed ? "w-[84px]" : "w-[256px]",
        )}
      >
        <div className={cx("flex items-center gap-2.5 px-4 pb-4 pt-5", collapsed && "flex-col px-3")}>
          <Link href="/app" className="flex min-w-0 items-center gap-2.5" aria-label="CRUX home">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] border border-[#d9d3f5] bg-[#f0edff] text-[#5b48f5]">
              <LogoMark className="h-[17px] w-[17px]" />
            </span>
            {!collapsed && (
              <span className="min-w-0 leading-none">
                <span className="block font-display text-[17px] font-bold tracking-[0.14em] text-fg">
                  CRUX
                </span>
                <span className="mt-1 block font-mono text-[9px] uppercase tracking-[0.13em] text-mute">
                  Permission layer
                </span>
              </span>
            )}
          </Link>
          {!collapsed && (
            <button
              type="button"
              onClick={() => setCollapsed(true)}
              aria-label="Collapse sidebar"
              title="Collapse sidebar"
              className="ml-auto flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-line text-mute transition hover:border-line2 hover:text-fg"
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          )}
        </div>

        {collapsed && (
          <button
            type="button"
            onClick={() => setCollapsed(false)}
            aria-label="Expand sidebar"
            title="Expand sidebar"
            className="mx-auto mb-3 flex h-8 w-8 items-center justify-center rounded-full border border-line text-mute transition hover:border-line2 hover:text-fg"
          >
            <PanelLeftOpen className="h-4 w-4" />
          </button>
        )}

        <div className={cx("pb-3", collapsed ? "px-3" : "px-4")}>
          <button
            type="button"
            onClick={() => openNewThesis()}
            title="State a belief"
            className={cx(
              "flex w-full items-center justify-center gap-2 rounded-full bg-[#5b48f5] text-[13px] font-semibold text-white transition hover:bg-[#4a38e0] active:scale-[0.98]",
              collapsed ? "h-10 px-0" : "h-10 px-4",
            )}
          >
            <Plus className="h-4 w-4" />
            {!collapsed && "State a belief"}
          </button>
        </div>

        {!collapsed && (
          <div className="px-5 pb-2 font-mono text-[9.5px] font-medium uppercase tracking-[0.16em] text-mute">
            Workspace
          </div>
        )}

        <nav className={cx("space-y-1", collapsed ? "px-2.5" : "px-3")} aria-label="Primary">
          {SIDEBAR_NAV.map((item) => {
            const Icon = item.icon;
            const isActive = item.key === active;
            return (
              <Link
                key={item.key}
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                title={collapsed ? item.label : undefined}
                className={cx(
                  "group relative flex items-center gap-3 rounded-[15px] px-2.5 py-2.5 transition",
                  isActive ? "bg-[#f4f2ff] text-fg" : "text-mute hover:bg-panel hover:text-fg",
                  collapsed && "justify-center px-0",
                )}
              >
                {isActive && (
                  <span
                    aria-hidden
                    className="absolute left-0 top-1/2 h-5 w-[2px] -translate-y-1/2 rounded-full bg-[#5b48f5]"
                  />
                )}
                <span
                  className={cx(
                    "flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] transition",
                    isActive ? "text-[#5b48f5]" : "text-mute group-hover:text-fg",
                  )}
                >
                  <Icon className="h-[19px] w-[19px]" strokeWidth={isActive ? 2.2 : 1.8} />
                </span>
                {!collapsed && (
                  <>
                    <span
                      className={cx(
                        "min-w-0 flex-1 truncate text-[13.5px] leading-tight",
                        isActive ? "font-semibold text-[#5b48f5]" : "font-medium",
                      )}
                    >
                      {item.label}
                    </span>
                    {item.key === "portfolio" && portfolioBadge != null && (
                      <span className="inline-flex h-[19px] min-w-[19px] shrink-0 items-center justify-center rounded-full bg-[#5b48f5] px-1.5 font-mono text-[9.5px] font-bold leading-none text-white">
                        {portfolioBadge}
                      </span>
                    )}
                  </>
                )}
                {collapsed && item.key === "portfolio" && portfolioBadge != null && (
                  <span className="absolute right-1 top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#5b48f5] px-1 font-mono text-[8.5px] font-bold text-white">
                    {portfolioBadge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="mt-auto space-y-3 px-3 pb-4 pt-5">
          {!collapsed ? (
            <>
              <button
                type="button"
                onClick={() => openAlerts()}
                className="flex w-full items-center justify-between gap-2 rounded-[18px] border border-line bg-panel px-3.5 py-2.5 text-left transition hover:border-line2"
              >
                <span className="flex items-center gap-2 text-[12.5px] font-medium text-fg">
                  <Bell className="h-3.5 w-3.5 text-[#5b48f5]" /> Alerts
                </span>
                {unreadAlerts > 0 ? (
                  <span className="inline-flex h-[19px] min-w-[19px] items-center justify-center rounded-full bg-[#5b48f5] px-1.5 font-mono text-[9.5px] font-bold leading-none text-white">
                    {unreadAlerts}
                  </span>
                ) : (
                  <span className="font-mono text-[9.5px] uppercase tracking-[0.08em] text-mute">none</span>
                )}
              </button>
              <Link
                href="/portfolio?tab=rules"
                className="block rounded-[18px] border border-line bg-panel px-3.5 py-3 transition hover:border-line2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-mute">
                    Saved rules
                  </span>
                  <span className="rounded-full border border-[#d9d3f5] bg-[#f0edff] px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.08em] text-[#5b48f5]">
                    {presetLabel}
                  </span>
                </div>
                <p className="mt-2 text-[11.5px] leading-relaxed text-dim">
                  {rulesSummary(rules.policy)}
                </p>
                <span className="mt-2 inline-flex items-center gap-1 text-[11.5px] font-medium text-[#5b48f5]">
                  Tune rules <ChevronDown className="h-3 w-3 -rotate-90" />
                </span>
              </Link>
              <p className="px-1 text-[10.5px] leading-relaxed text-mute">
                Paper portfolio only. No orders, no custody.
              </p>
            </>
          ) : (
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => openAlerts()}
                title={unreadAlerts > 0 ? `Alerts · ${unreadAlerts} unread` : "Alerts"}
                className="relative mx-auto flex h-10 w-10 items-center justify-center rounded-full border border-line bg-panel text-[#5b48f5] transition hover:border-line2"
              >
                <Bell className="h-4 w-4" />
                {unreadAlerts > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#5b48f5] px-1 font-mono text-[8px] font-bold leading-none text-white">
                    {unreadAlerts}
                  </span>
                )}
              </button>
              <Link
                href="/portfolio?tab=rules"
                title={`Saved rules · ${presetLabel}`}
                className="mx-auto flex h-10 w-10 items-center justify-center rounded-full border border-line bg-panel text-[#5b48f5] transition hover:border-line2"
              >
                <Settings2 className="h-4 w-4" />
              </Link>
            </div>
          )}

          <button
            type="button"
            onClick={() => setProfileOpen(true)}
            title="Open your CRUX profile"
            className={cx(
              "flex w-full items-center gap-2.5 rounded-[18px] border border-line bg-panel p-2 text-left transition hover:border-line2",
              collapsed && "justify-center border-transparent bg-transparent p-0",
            )}
          >
            <Avatar src={profile.avatarUrl} name={profile.name || "Explorer"} size={32} />
            {!collapsed && (
              <>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[12.5px] font-semibold text-fg">
                    {profile.handle ? `@${profile.handle}` : profile.name || "Explorer"}
                  </span>
                  <span className="mt-0.5 block truncate font-mono text-[9px] uppercase tracking-[0.1em] text-mute">
                    {profile.mode === "tuned" ? "Tuned profile" : "Neutral profile"}
                  </span>
                </span>
                <ChevronDown className="h-3.5 w-3.5 shrink-0 text-mute" />
              </>
            )}
          </button>
        </div>
      </aside>

      {/* -------------------------------- Main column -------------------------------- */}
      <div className="min-w-0 flex-1">
        {/* Mobile top bar */}
        <header className="sticky top-0 z-30 border-b border-line/70 bg-[#f6f5fb]/88 backdrop-blur-xl lg:hidden">
          <div className="flex h-[56px] items-center justify-between gap-3 px-4">
            <Link href="/app" className="flex min-w-0 items-center gap-2">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[9px] border border-[#d9d3f5] bg-[#f0edff] text-[#5b48f5]">
                <LogoMark className="h-3.5 w-3.5" />
              </span>
              <span className="truncate font-display text-[16px] font-semibold tracking-tight text-fg">
                {SECTION_TITLE[active]}
              </span>
            </Link>
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() => openAlerts()}
                aria-label={unreadAlerts > 0 ? `Alerts, ${unreadAlerts} unread` : "Alerts"}
                className="relative flex h-9 w-9 items-center justify-center rounded-full border border-line bg-panel text-[#5b48f5] transition active:scale-95"
              >
                <Bell className="h-[17px] w-[17px]" />
                {unreadAlerts > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#5b48f5] px-1 font-mono text-[8px] font-bold leading-none text-white">
                    {unreadAlerts}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => openNewThesis()}
                aria-label="State a belief"
                title="State a belief"
                className="flex h-9 w-9 items-center justify-center rounded-full bg-[#5b48f5] text-white transition active:scale-95"
              >
                <Plus className="h-[18px] w-[18px]" strokeWidth={2.4} />
              </button>
              <button
                type="button"
                onClick={() => setProfileOpen(true)}
                aria-label="Open profile"
                className="flex h-9 max-w-[150px] items-center gap-1.5 rounded-full border border-line bg-panel pl-1 pr-2 transition active:scale-[0.98]"
              >
                <Avatar src={profile.avatarUrl} name={profile.name || "Explorer"} size={26} />
                <span className="truncate font-mono text-[11px] font-medium text-fg">
                  {profile.handle ? `@${profile.handle}` : profile.name || "Explorer"}
                </span>
                <ChevronDown className="h-3 w-3 shrink-0 text-mute" />
              </button>
            </div>
          </div>
        </header>

        <div className="pb-28 lg:pb-0">{children}</div>
      </div>

      {/* -------------------------------- Mobile bottom nav -------------------------------- */}
      <nav
        className="fixed inset-x-0 bottom-0 z-40 lg:hidden"
        style={{ paddingBottom: "calc(env(safe-area-inset-bottom) + 8px)" }}
        aria-label="Primary"
      >
        <div className="mx-auto max-w-[520px] px-3">
          <div className="relative flex items-end justify-between rounded-[24px] border border-line bg-[#ffffff]/95 px-1.5 pb-2 pt-2 shadow-[0_-20px_50px_rgba(0,0,0,0.6)] backdrop-blur-xl">
            {NAV.map((item) => {
              const Icon = item.icon;
              const isActive = item.key === bottomActive;
              if (item.key === "search") {
                return (
                  <Link
                    key={item.key}
                    href={item.href}
                    aria-current={isActive ? "page" : undefined}
                    className="flex flex-1 flex-col items-center gap-1.5"
                  >
                    <span
                      className={cx(
                        "flex h-[50px] w-[50px] -translate-y-5 items-center justify-center rounded-full bg-[#5b48f5] text-white shadow-[0_10px_24px_rgba(0,0,0,0.5)] transition active:scale-95",
                        isActive && "ring-2 ring-[#4a38e0] ring-offset-2 ring-offset-[#ffffff]",
                      )}
                    >
                      <Search className="h-[21px] w-[21px]" strokeWidth={2.2} />
                    </span>
                    <span
                      className={cx(
                        "-mt-3 text-[10px] leading-none",
                        isActive ? "font-semibold text-[#5b48f5]" : "font-medium text-mute",
                      )}
                    >
                      Search
                    </span>
                  </Link>
                );
              }
              return (
                <Link
                  key={item.key}
                  href={item.href}
                  aria-current={isActive ? "page" : undefined}
                  className="relative flex flex-1 flex-col items-center gap-1.5 py-0.5"
                >
                  <span
                    className={cx(
                      "relative flex h-7 w-9 items-center justify-center rounded-full transition",
                      isActive ? "text-[#5b48f5]" : "text-mute",
                    )}
                  >
                    <Icon className="h-[20px] w-[20px]" strokeWidth={isActive ? 2.2 : 1.8} />
                    {item.key === "portfolio" && portfolioBadge != null && (
                      <span className="absolute right-0 top-0 flex h-[15px] min-w-[15px] items-center justify-center rounded-full bg-[#5b48f5] px-1 font-mono text-[8px] font-bold leading-none text-white">
                        {portfolioBadge}
                      </span>
                    )}
                  </span>
                  <span
                    className={cx(
                      "text-[10px] leading-none",
                      isActive ? "font-semibold text-[#5b48f5]" : "font-medium text-mute",
                    )}
                  >
                    {item.label}
                  </span>
                </Link>
              );
            })}
          </div>
        </div>
      </nav>

      {/* ------------------------------- Global overlays ------------------------------- */}
      <ProfileMenuSheet open={profileOpen} onClose={() => setProfileOpen(false)} stats={stats} />
      <AlertsSheet />
      <NewThesisSheet />
      <XConnectSheet />
      <Toaster />
    </div>
  );
}
