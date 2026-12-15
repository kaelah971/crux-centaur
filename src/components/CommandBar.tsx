import Link from "next/link";
import type { LedgerStats } from "@/lib/types";
import { LogoMark, cx } from "./ui";

export type ActiveTab = "radar" | "watchbook" | "ledger";

export function CommandBar({ active, stats }: { active: ActiveTab; stats: LedgerStats }) {
  const nav: { key: ActiveTab; href: string; label: string; badge?: string; alert?: boolean }[] = [
    { key: "radar", href: "/", label: "Radar & Gate" },
    {
      key: "watchbook",
      href: "/watchbook",
      label: "Kill-Switch Watchbook",
      badge: stats.activeTickets > 0 ? String(stats.activeTickets) : undefined,
      alert: stats.triggeredTickets > 0,
    },
    {
      key: "ledger",
      href: "/ledger",
      label: "Proof Ledger",
      badge: stats.trapsBlocked > 0 ? String(stats.trapsBlocked) : undefined,
    },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-line/80 bg-ink/85 backdrop-blur-xl">
      <div className="mx-auto flex max-w-[1640px] flex-wrap items-center gap-x-4 gap-y-3 px-4 py-3 lg:min-h-16 lg:flex-nowrap lg:px-6 lg:py-0">
        <Link href="/" className="group flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-brand/30 bg-brand/[0.08] text-brand transition group-hover:border-brand/60 group-hover:bg-brand/[0.14]">
            <LogoMark className="h-[19px] w-[19px]" />
          </span>
          <span className="leading-none">
            <span className="block font-display text-[19px] font-bold tracking-[0.09em] text-fg">
              CRUX
            </span>
            <span className="mt-0.5 hidden font-mono text-[9px] uppercase tracking-[0.2em] text-mute xl:block">
              Signal permission layer
            </span>
          </span>
        </Link>

        <nav className="order-3 flex w-full items-center gap-1 overflow-x-auto rounded-xl border border-line bg-panel/70 p-1 lg:order-none lg:ml-3 lg:w-auto">
          {nav.map((item) => {
            const isActive = item.key === active;
            return (
              <Link
                key={item.key}
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className={cx(
                  "inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12.5px] font-medium transition",
                  isActive
                    ? "bg-fg text-[#090c11] shadow-sm"
                    : "text-dim hover:bg-white/[0.05] hover:text-fg",
                )}
              >
                {item.label}
                {item.badge && (
                  <span
                    className={cx(
                      "inline-flex min-w-[18px] items-center justify-center rounded-md px-1 py-px font-mono text-[10px] font-bold",
                      item.alert
                        ? "bg-trap text-[#16040a]"
                        : isActive
                          ? "bg-[#090c11]/12 text-[#090c11]"
                          : "bg-white/[0.07] text-dim",
                    )}
                  >
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="ml-auto flex items-center gap-3">
          <div className="hidden items-center gap-3 font-mono text-[10px] tracking-[0.08em] text-mute xl:flex">
            <span>
              TRAPS BLOCKED{" "}
              <b className={stats.trapsBlocked > 0 ? "text-[#ff93a2]" : "text-dim"}>
                {stats.trapsBlocked}
              </b>
            </span>
            <span className="h-3 w-px bg-line2" />
            <span>
              FIRED{" "}
              <b className={stats.killSwitchesFired > 0 ? "text-trap" : "text-dim"}>
                {stats.killSwitchesFired}
              </b>
            </span>
            <span className="h-3 w-px bg-line2" />
            <span>
              ARMED <b className="text-dim">{stats.activeTickets}</b>
            </span>
          </div>
          <span className="inline-flex items-center gap-2 rounded-full border border-alpha/25 bg-alpha/[0.08] px-2.5 py-1 font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-alpha">
            <span className="relative flex h-1.5 w-1.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-alpha opacity-60" />
              <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-alpha" />
            </span>
            Live · Centaur v2
          </span>
        </div>
      </div>
    </header>
  );
}
