"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import {
  Home,
  Radar,
  ShieldAlert,
  BookLock,
  GitBranch,
  PanelLeftClose,
  PanelLeftOpen,
  ExternalLink,
} from "lucide-react";
import type { LedgerStats } from "@/lib/types";
import { cx, LogoMark } from "./ui";

export type ShellTab = "home" | "radar" | "watchbook" | "ledger";

interface NavItem {
  key: ShellTab;
  href: string;
  label: string;
  sub: string;
  icon: typeof Radar;
}

const NAV: NavItem[] = [
  { key: "home", href: "/", label: "Home", sub: "Overview & how it works", icon: Home },
  { key: "radar", href: "/app", label: "Radar & Gate", sub: "Scan · gate · arm", icon: Radar },
  { key: "watchbook", href: "/watchbook", label: "Watchbook", sub: "Kill-switch tickets", icon: ShieldAlert },
  { key: "ledger", href: "/ledger", label: "Proof Ledger", sub: "Receipts · graveyard", icon: BookLock },
];

export function AppShell({
  active,
  stats,
  children,
}: {
  active: ShellTab;
  stats: LedgerStats;
  children: ReactNode;
}) {
  const [collapsed, setCollapsed] = useState(false);

  const badgeFor = (key: ShellTab): string | undefined => {
    if (key === "watchbook" && stats.activeTickets > 0) return String(stats.activeTickets);
    if (key === "ledger" && stats.trapsBlocked > 0) return String(stats.trapsBlocked);
    return undefined;
  };

  return (
    <div className="min-h-screen lg:flex">
      {/* ---------------- Desktop sidebar ---------------- */}
      <aside
        className={cx(
          "sticky top-0 z-40 hidden h-screen shrink-0 flex-col border-r border-line/80 bg-[#090c11]/95 backdrop-blur-xl transition-[width] duration-300 lg:flex",
          collapsed ? "w-[84px]" : "w-[272px]",
        )}
      >
        <div className="flex items-center gap-3 px-5 pb-4 pt-6">
          <Link href="/" className="flex min-w-0 items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-brand/30 bg-brand/[0.08] text-brand">
              <LogoMark className="h-[21px] w-[21px]" />
            </span>
            {!collapsed && (
              <span className="min-w-0 leading-none">
                <span className="block font-display text-[19px] font-bold tracking-[0.09em] text-fg">
                  CRUX
                </span>
                <span className="mt-1 block font-mono text-[9px] uppercase tracking-[0.2em] text-mute">
                  Signal permission layer
                </span>
              </span>
            )}
          </Link>
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className={cx(
              "ml-auto flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-line bg-white/[0.03] text-mute transition hover:bg-white/[0.07] hover:text-fg",
              collapsed && "mx-auto mt-2",
            )}
          >
            {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
          </button>
        </div>

        {!collapsed && (
          <div className="px-5 pb-2 font-mono text-[9.5px] uppercase tracking-[0.2em] text-mute">
            Workspace
          </div>
        )}

        <nav className="space-y-1 px-3">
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
                  "group flex items-center gap-3 rounded-2xl px-3 py-2.5 transition",
                  isActive
                    ? "bg-brand/[0.12] shadow-[inset_0_0_0_1px_rgba(212,255,95,0.22)]"
                    : "hover:bg-white/[0.045]",
                  collapsed && "justify-center px-2",
                )}
              >
                <span
                  className={cx(
                    "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition",
                    isActive
                      ? "bg-brand text-[#0a0d12]"
                      : "bg-white/[0.05] text-dim group-hover:bg-white/[0.09] group-hover:text-fg",
                  )}
                >
                  <Icon className="h-[18px] w-[18px]" />
                </span>
                {!collapsed && (
                  <>
                    <span className="min-w-0 flex-1">
                      <span
                        className={cx(
                          "block truncate text-[13.5px] font-medium leading-tight",
                          isActive ? "text-fg" : "text-dim group-hover:text-fg",
                        )}
                      >
                        {item.label}
                      </span>
                      <span className="mt-0.5 block truncate text-[11px] leading-tight text-mute">
                        {item.sub}
                      </span>
                    </span>
                    {badge && (
                      <span
                        className={cx(
                          "inline-flex min-w-[22px] shrink-0 items-center justify-center rounded-full px-1.5 py-0.5 font-mono text-[10px] font-bold",
                          item.key === "watchbook" && stats.triggeredTickets > 0
                            ? "bg-trap text-[#16040a]"
                            : "bg-brand text-[#0a0d12]",
                        )}
                      >
                        {badge}
                      </span>
                    )}
                  </>
                )}
              </Link>
            );
          })}
        </nav>

        {!collapsed ? (
          <>
            <div className="mx-5 mt-5 border-t border-line/70" />
            <div className="px-5 py-4">
              <div className="font-mono text-[9.5px] uppercase tracking-[0.2em] text-mute">
                Live · Centaur v2
              </div>
              <div className="mt-3 space-y-2.5">
                <StatRow label="Traps blocked" value={stats.trapsBlocked} tone="text-[#ff93a2]" />
                <StatRow label="Kill-switches fired" value={stats.killSwitchesFired} tone="text-trap" />
                <StatRow label="Tickets armed" value={stats.activeTickets} tone="text-alpha" />
                <StatRow label="Overrides logged" value={stats.overrides} tone="text-warn" />
              </div>
            </div>
          </>
        ) : (
          <div className="mx-auto mt-5 flex flex-col items-center gap-3 border-t border-line/70 pt-5">
            <span
              className="flex h-9 w-9 items-center justify-center rounded-full bg-alpha/10 font-mono text-[10px] font-bold text-alpha"
              title={`${stats.trapsBlocked} traps blocked`}
            >
              {stats.trapsBlocked}
            </span>
            <span
              className="flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.05] font-mono text-[10px] font-bold text-dim"
              title={`${stats.activeTickets} tickets armed`}
            >
              {stats.activeTickets}
            </span>
          </div>
        )}

        <div className="mt-auto px-3 pb-5">
          {!collapsed ? (
            <div className="rounded-2xl border border-line bg-panel2/50 p-3.5">
              <div className="flex items-center gap-2 text-[12px] font-medium text-fg">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-alpha opacity-60" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-alpha" />
                </span>
                Live · Centaur API v2
              </div>
              <p className="mt-1.5 text-[11px] leading-relaxed text-mute">
                Paper tickets only. CRUX places no orders and holds no funds.
              </p>
              <a
                href="https://github.com/kaelah971/crux-centaur"
                target="_blank"
                rel="noopener noreferrer"
                className="mt-2.5 inline-flex items-center gap-1.5 text-[11.5px] font-medium text-info hover:underline"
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
              className="mx-auto flex h-10 w-10 items-center justify-center rounded-2xl border border-line bg-white/[0.04] text-dim transition hover:text-fg"
            >
              <GitBranch className="h-4 w-4" />
            </a>
          )}
        </div>
      </aside>

      {/* ---------------- Main column ---------------- */}
      <div className="min-w-0 flex-1">
        {/* Mobile top bar */}
        <header className="sticky top-0 z-40 border-b border-line/80 bg-ink/85 backdrop-blur-xl lg:hidden">
          <div className="flex items-center gap-3 px-4 pb-3 pt-3">
            <Link href="/" className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-2xl border border-brand/30 bg-brand/[0.08] text-brand">
                <LogoMark className="h-[19px] w-[19px]" />
              </span>
              <span className="font-display text-[17px] font-bold tracking-[0.09em] text-fg">CRUX</span>
            </Link>
            <span className="ml-auto inline-flex items-center gap-1.5 rounded-full border border-alpha/25 bg-alpha/[0.08] px-2.5 py-1 font-mono text-[9.5px] font-medium uppercase tracking-[0.12em] text-alpha">
              <span className="relative flex h-1.5 w-1.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-alpha opacity-60" />
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-alpha" />
              </span>
              Live · Centaur v2
            </span>
          </div>
        </header>

        <div className="pb-28 lg:pb-0">{children}</div>
      </div>

      {/* ---------------- Mobile floating pill tab bar (iOS) ---------------- */}
      <nav
        className="fixed inset-x-3 bottom-3 z-40 lg:hidden"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
        aria-label="Primary"
      >
        <div className="mx-auto grid max-w-md grid-cols-4 rounded-[28px] border border-line2/70 bg-[#0b0f16]/90 px-2 py-1.5 shadow-[0_20px_45px_-12px_rgba(0,0,0,0.85)] backdrop-blur-xl">
          {NAV.map((item) => {
            const Icon = item.icon;
            const isActive = item.key === active;
            const badge = badgeFor(item.key);
            return (
              <Link
                key={item.key}
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className="relative flex flex-col items-center gap-0.5 rounded-2xl px-1 py-1.5"
              >
                {isActive && (
                  <span className="absolute left-1/2 top-0 h-[3px] w-8 -translate-x-1/2 rounded-full bg-brand" />
                )}
                <span className="relative">
                  <Icon
                    className={cx(
                      "h-[22px] w-[22px] transition",
                      isActive ? "text-brand" : "text-mute",
                    )}
                  />
                  {badge && (
                    <span className="absolute -right-2.5 -top-1 inline-flex min-w-[16px] items-center justify-center rounded-full bg-brand px-1 py-px font-mono text-[9px] font-bold leading-none text-[#0a0d12]">
                      {badge}
                    </span>
                  )}
                </span>
                <span
                  className={cx(
                    "text-[10px] font-medium leading-tight",
                    isActive ? "text-brand" : "text-mute",
                  )}
                >
                  {item.key === "home"
                    ? "Home"
                    : item.key === "radar"
                      ? "Radar"
                      : item.key === "watchbook"
                        ? "Watchbook"
                        : "Ledger"}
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
      <span className="text-[11.5px] text-mute">{label}</span>
      <span className={cx("font-mono text-[12px] font-semibold", tone)}>{value}</span>
    </div>
  );
}
