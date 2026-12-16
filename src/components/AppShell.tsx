"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  House,
  Radar,
  ShieldAlert,
  BookLock,
  GitBranch,
  ExternalLink,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";
import type { LedgerStats } from "@/lib/types";
import { cx, LogoMark } from "./ui";

export type ShellTab = "home" | "radar" | "watchbook" | "ledger";

interface NavItem {
  key: ShellTab;
  href: string;
  label: string;
  sub: string;
  short: string;
  icon: typeof Radar;
}

const NAV: NavItem[] = [
  { key: "home", href: "/app", label: "Home", sub: "Signals overview", short: "Home", icon: House },
  { key: "radar", href: "/radar", label: "Radar & Gate", sub: "Scan, gate, arm", short: "Radar", icon: Radar },
  {
    key: "watchbook",
    href: "/watchbook",
    label: "Watchbook",
    sub: "Armed theses",
    short: "Watchbook",
    icon: ShieldAlert,
  },
  {
    key: "ledger",
    href: "/ledger",
    label: "Proof Ledger",
    sub: "Receipts & events",
    short: "Ledger",
    icon: BookLock,
  },
];

function activeTabFor(pathname: string): ShellTab {
  if (pathname.startsWith("/radar")) return "radar";
  if (pathname.startsWith("/watchbook")) return "watchbook";
  if (pathname.startsWith("/ledger")) return "ledger";
  return "home";
}

export function AppShell({
  stats,
  children,
}: {
  stats: LedgerStats;
  children: ReactNode;
}) {
  const pathname = usePathname() ?? "";
  const active = activeTabFor(pathname);
  const [collapsed, setCollapsed] = useState(false);

  const badgeFor = (key: ShellTab): { text: string; alert?: boolean } | null => {
    if (key === "watchbook" && stats.activeTickets > 0) {
      return { text: String(stats.activeTickets), alert: stats.triggeredTickets > 0 };
    }
    if (key === "ledger" && stats.trapsBlocked > 0) return { text: String(stats.trapsBlocked) };
    return null;
  };

  return (
    <div className="crux-app lg:flex">
      {/* ---------------- Desktop sidebar ---------------- */}
      <aside
        className={cx(
          "sticky top-0 z-40 hidden h-screen shrink-0 flex-col border-r border-line bg-white/80 backdrop-blur-xl transition-[width] duration-300 lg:flex",
          collapsed ? "w-[86px]" : "w-[268px]",
        )}
      >
        <div className={cx("flex items-center gap-3 px-5 pb-5 pt-6", collapsed && "flex-col px-3")}>
          <Link href="/app" className="flex min-w-0 items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[16px] bg-[#5b48f5] text-white shadow-hero">
              <LogoMark className="h-[21px] w-[21px]" />
            </span>
            {!collapsed && (
              <span className="min-w-0 leading-none">
                <span className="block font-display text-[19px] font-bold tracking-[0.08em] text-fg">
                  CRUX
                </span>
                <span className="mt-1 block text-[11px] text-mute">Signal permission layer</span>
              </span>
            )}
          </Link>
          {!collapsed && (
            <button
              type="button"
              onClick={() => setCollapsed(true)}
              aria-label="Collapse sidebar"
              title="Collapse sidebar"
              className="ml-auto flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#f3f1fa] text-mute transition hover:bg-[#eae7f6] hover:text-fg"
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
            className="mx-auto mb-4 flex h-8 w-8 items-center justify-center rounded-full bg-[#f3f1fa] text-mute transition hover:bg-[#eae7f6] hover:text-fg"
          >
            <PanelLeftOpen className="h-4 w-4" />
          </button>
        )}

        {!collapsed && (
          <div className="px-6 pb-2 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-mute">
            Menu
          </div>
        )}

        <nav className={cx("space-y-1.5", collapsed ? "px-3" : "px-4")}>
          {NAV.map((item) => {
            const Icon = item.icon;
            const isActive = item.key === active;
            const badge = badgeFor(item.key);
            return (
              <Link
                key={item.key}
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                title={collapsed ? item.label : undefined}
                className={cx(
                  "group flex items-center gap-3 rounded-[18px] p-2 transition",
                  isActive ? "bg-[#5b48f5]/[0.08]" : "hover:bg-[#f7f6fb]",
                  collapsed && "justify-center",
                )}
              >
                <span
                  className={cx(
                    "relative flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px] transition",
                    isActive
                      ? "bg-[#5b48f5] text-white shadow-[0_8px_18px_-8px_rgba(91,72,245,0.65)]"
                      : "bg-[#f4f2fb] text-[#6f6c84] group-hover:text-fg",
                  )}
                >
                  <Icon className="h-[19px] w-[19px]" />
                </span>
                {!collapsed && (
                  <>
                    <span className="min-w-0 flex-1">
                      <span
                        className={cx(
                          "block truncate text-[14px] leading-tight",
                          isActive ? "font-semibold text-fg" : "font-medium text-[#5e5b71] group-hover:text-fg",
                        )}
                      >
                        {item.label}
                      </span>
                      <span className="mt-0.5 block truncate text-[11.5px] leading-tight text-mute">
                        {item.sub}
                      </span>
                    </span>
                    {badge && (
                      <span
                        className={cx(
                          "inline-flex min-w-[22px] shrink-0 items-center justify-center rounded-full px-1.5 py-0.5 text-[10.5px] font-bold text-white",
                          badge.alert ? "bg-[#ef4468]" : "bg-[#5b48f5]",
                        )}
                      >
                        {badge.text}
                      </span>
                    )}
                  </>
                )}
                {collapsed && badge && (
                  <span
                    className={cx(
                      "absolute right-1 top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full px-1 text-[9px] font-bold text-white",
                      badge.alert ? "bg-[#ef4468]" : "bg-[#5b48f5]",
                    )}
                  >
                    {badge.text}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        {!collapsed ? (
          <>
            <div className="mx-5 mt-6 border-t border-line" />
            <div className="px-5 py-4">
              <div className="inline-flex items-center gap-2 rounded-full bg-[#0fa875]/[0.1] px-2.5 py-1 text-[11px] font-semibold text-[#0a9468]">
                <span className="relative flex h-1.5 w-1.5">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#0fa875] opacity-60" />
                  <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-[#0fa875]" />
                </span>
                Live · Centaur v2
              </div>
              <div className="mt-4 space-y-2.5">
                <StatRow label="Traps blocked" value={stats.trapsBlocked} tone="text-[#dc2f55]" />
                <StatRow label="Kill-switches fired" value={stats.killSwitchesFired} tone="text-[#dc2f55]" />
                <StatRow label="Tickets armed" value={stats.activeTickets} tone="text-[#0a9468]" />
                <StatRow label="Overrides logged" value={stats.overrides} tone="text-[#bd7704]" />
              </div>
            </div>
          </>
        ) : (
          <div className="mx-auto mt-5 flex flex-col items-center gap-2.5 border-t border-line pt-5">
            <span
              className="flex h-9 w-9 items-center justify-center rounded-full bg-[#ef4468]/[0.1] text-[11px] font-bold text-[#dc2f55]"
              title={`${stats.trapsBlocked} traps blocked`}
            >
              {stats.trapsBlocked}
            </span>
            <span
              className="flex h-9 w-9 items-center justify-center rounded-full bg-[#0fa875]/[0.1] text-[11px] font-bold text-[#0a9468]"
              title={`${stats.activeTickets} tickets armed`}
            >
              {stats.activeTickets}
            </span>
          </div>
        )}

        <div className="mt-auto px-4 pb-5">
          {!collapsed ? (
            <div className="rounded-[20px] bg-[#f7f6fb] p-3.5">
              <p className="text-[11.5px] leading-relaxed text-mute">
                Paper tickets only. CRUX places no orders and holds no funds.
              </p>
              <a
                href="https://github.com/kaelah971/crux-centaur"
                target="_blank"
                rel="noopener noreferrer"
                className="mt-2 inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#4f3ef0] hover:underline"
              >
                <GitBranch className="h-3.5 w-3.5" /> View source <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          ) : (
            <a
              href="https://github.com/kaelah971/crux-centaur"
              target="_blank"
              rel="noopener noreferrer"
              title="View source on GitHub"
              className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-[#f3f1fa] text-mute transition hover:text-fg"
            >
              <GitBranch className="h-4 w-4" />
            </a>
          )}
        </div>
      </aside>

      {/* ---------------- Main column ---------------- */}
      <div className="min-w-0 flex-1">
        {/* Mobile top bar */}
        <header className="sticky top-0 z-30 bg-[#f2f1f7]/85 backdrop-blur-xl lg:hidden">
          <div className="flex items-center justify-between gap-3 px-4 pb-2 pt-4">
            <Link href="/app" className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-[13px] bg-[#5b48f5] text-white shadow-hero">
                <LogoMark className="h-[17px] w-[17px]" />
              </span>
              <span className="font-display text-[18px] font-bold tracking-[0.08em] text-fg">
                CRUX
              </span>
            </Link>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-[11.5px] font-semibold text-[#0a9468] shadow-soft">
              <span className="relative flex h-1.5 w-1.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#0fa875] opacity-60" />
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-[#0fa875]" />
              </span>
              Live
            </span>
          </div>
        </header>

        <div className="pb-32 lg:pb-0">{children}</div>
      </div>

      {/* ---------------- Mobile floating tab bar (iOS) ---------------- */}
      <nav
        className="fixed inset-x-0 bottom-0 z-40 px-4 pb-3 lg:hidden"
        style={{ paddingBottom: "calc(env(safe-area-inset-bottom) + 12px)" }}
        aria-label="Primary"
      >
        <div className="mx-auto flex max-w-md items-center justify-between gap-1 rounded-full border border-white/70 bg-white/90 px-2.5 py-2 shadow-float backdrop-blur-xl">
          {NAV.map((item) => {
            const Icon = item.icon;
            const isActive = item.key === active;
            const badge = badgeFor(item.key);
            return (
              <Link
                key={item.key}
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className="flex flex-1 flex-col items-center gap-1 rounded-full py-0.5"
              >
                <span
                  className={cx(
                    "relative flex h-8 w-12 items-center justify-center rounded-full transition",
                    isActive
                      ? "bg-[#5b48f5]/[0.1] text-[#5b48f5]"
                      : "text-[#9b98ad]",
                  )}
                >
                  <Icon className="h-[21px] w-[21px]" strokeWidth={isActive ? 2.3 : 1.9} />
                  {badge && (
                    <span
                      className={cx(
                        "absolute right-1.5 -top-0.5 flex h-[17px] min-w-[17px] items-center justify-center rounded-full px-1 text-[9.5px] font-bold leading-none text-white",
                        badge.alert ? "bg-[#ef4468]" : "bg-[#5b48f5]",
                      )}
                    >
                      {badge.text}
                    </span>
                  )}
                </span>
                <span
                  className={cx(
                    "text-[10.5px] leading-none",
                    isActive ? "font-semibold text-[#5b48f5]" : "font-medium text-[#9b98ad]",
                  )}
                >
                  {item.short}
                </span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

function StatRow({ label, value, tone }: { label: string; value: number; tone: string }) {
  return (
    <div className="flex items-baseline justify-between gap-2">
      <span className="text-[12px] text-mute">{label}</span>
      <span className={cx("font-display text-[13px] font-bold", tone)}>{value}</span>
    </div>
  );
}
