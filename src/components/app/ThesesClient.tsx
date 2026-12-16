"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Archive,
  ArrowRight,
  ArrowUpRight,
  Bookmark,
  BookOpen,
  FileText,
  Plus,
  Search,
  Sparkles,
  Target,
  X,
} from "lucide-react";
import {
  toggleArchivedCreated,
  toggleFollowedThesis,
  useAppState,
  type CreatedThesis,
} from "@/lib/app-store";
import { ageLabel, thesisHref, TOPICS, TOPIC_LABEL, topicForThesis, type TopicId } from "@/lib/thesis-view";
import { showToast } from "@/lib/toast-store";
import { openNewThesis } from "@/lib/ui-store";
import type { PaperTicketLite } from "@/lib/types";
import { cx } from "@/components/ui";
import {
  MonoTag,
  Pill,
  SegTabs,
  SideChip,
  TickerAvatar,
  UnderlineTabs,
} from "./primitives";
import { ThesisCard } from "./ThesisCard";
import type { FeedThesis } from "@/lib/feed";

type View = "discover" | "my";
type MyTab = "all" | "saved" | "created" | "following" | "paper" | "archived";
type TopicFilter = "all" | TopicId;

const MY_TABS: { key: MyTab; label: string }[] = [
  { key: "all", label: "All" },
  { key: "saved", label: "Saved" },
  { key: "created", label: "Created" },
  { key: "following", label: "Following" },
  { key: "paper", label: "Paper" },
  { key: "archived", label: "Archived" },
];

const TICKET_TONE: Record<string, string> = {
  ARMED: "border-[#bfe7d6] bg-[#eefbf5] text-[#0a7a57]",
  WARNING: "border-[#f0d9ae] bg-[#fff7e8] text-[#9a6200]",
  KILL_SWITCH_TRIGGERED: "border-[#f1c9cd] bg-[#fff1f2] text-[#d23c50]",
  CLOSED: "border-line bg-panel2 text-mute",
};

const TICKET_LABEL: Record<string, string> = {
  ARMED: "Armed",
  WARNING: "Warning",
  KILL_SWITCH_TRIGGERED: "Kill-switch fired",
  CLOSED: "Closed",
};

function matchesQuery(t: FeedThesis, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const hay = [
    t.asset.symbol,
    t.asset.name,
    t.thesis.title,
    t.thesis.statement,
    t.thesis.category ?? "",
    t.thesis.wrongIf ?? "",
    t.thesis.mustBeTrue ?? "",
  ]
    .join(" ")
    .toLowerCase();
  return q
    .split(/\s+/)
    .filter(Boolean)
    .every((word) => hay.includes(word));
}

function PremiseCard({
  item,
  nowIso,
  archived = false,
  onOpenTerminal,
}: {
  item: CreatedThesis;
  nowIso: string;
  archived?: boolean;
  onOpenTerminal?: (href: string) => void;
}) {
  const matchedHref =
    item.matchedThesisId != null && item.matchedAssetId != null
      ? thesisHref(item.matchedAssetId, item.matchedThesisId)
      : null;
  return (
    <article className="rounded-[24px] border border-[#d3ccf5] bg-[linear-gradient(140deg,#f3f0ff_0%,#ffffff_75%)] p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 font-mono text-[9.5px] uppercase tracking-[0.14em] text-[#5b48f5]">
          <Sparkles className="h-3.5 w-3.5" /> Your premise
        </span>
        <span className="font-mono text-[9.5px] uppercase tracking-[0.08em] text-mute">
          {item.source === "onboarding" ? "Seeded in set-up" : "Composer"} · {ageLabel(item.createdAt, nowIso)}
        </span>
      </div>
      <blockquote className="mt-3 font-display text-[19px] font-semibold leading-snug tracking-[-0.01em] text-fg sm:text-[21px]">
        “{item.text}”
      </blockquote>

      {item.matchedThesisId != null && item.matchedSymbol && item.matchedTitle ? (
        <div className="mt-4 rounded-[18px] border border-line bg-[#f4f2fc] p-3.5">
          <div className="flex items-start gap-3">
            <TickerAvatar symbol={item.matchedSymbol} size="sm" />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-display text-[13px] font-semibold text-fg">
                  {item.matchedSymbol}
                </span>
                <span className="rounded-full border border-line bg-panel2 px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.08em] text-[#0a7a57]">
                  Closest live thesis
                </span>
                {item.matchedCount > 1 && (
                  <span className="font-mono text-[9.5px] text-mute">
                    +{item.matchedCount - 1} more matched
                  </span>
                )}
              </div>
              <p className="mt-1 text-[13px] font-medium leading-snug text-fg">
                {item.matchedTitle}
              </p>
            </div>
          </div>
        </div>
      ) : (
        <div className="mt-4 rounded-[18px] border border-dashed border-line2 bg-[#f4f2fc] px-3.5 py-3 text-[12px] leading-relaxed text-mute">
          No live Centaur thesis matches this sentence yet. CRUX keeps it here and only pairs it
          with real live theses when they appear.
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <span className="font-mono text-[10px] text-mute">
          You · {ageLabel(item.createdAt, nowIso)}
        </span>
        <div className="flex items-center gap-2">
          {matchedHref && !archived && (
            <button
              type="button"
              onClick={() => (onOpenTerminal ? onOpenTerminal(matchedHref) : undefined)}
              className="inline-flex items-center gap-1 rounded-full border border-line px-3.5 py-2 text-[12px] font-medium text-fg transition hover:border-line2"
            >
              Explore match <ArrowRight className="h-3 w-3" />
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              toggleArchivedCreated(item.id);
              showToast(archived ? "Premise restored" : "Premise archived");
            }}
            className="inline-flex items-center gap-1 rounded-full border border-line px-3.5 py-2 text-[12px] font-medium text-dim transition hover:border-[#d9d3f5] hover:text-[#5b48f5]"
          >
            <Archive className="h-3 w-3" /> {archived ? "Restore" : "Archive"}
          </button>
        </div>
      </div>
    </article>
  );
}

function TicketCard({ ticket, nowIso }: { ticket: PaperTicketLite; nowIso: string }) {
  return (
    <article className="rounded-[24px] border border-line bg-panel p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <TickerAvatar symbol={ticket.assetSymbol} size="md" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-display text-[14.5px] font-semibold text-fg">
              {ticket.assetSymbol}
            </span>
            <SideChip side={ticket.direction} />
            <span className="rounded-full border border-line bg-panel2 px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.08em] text-mute">
              Paper ticket
            </span>
          </div>
          <div className="mt-1 font-mono text-[10px] text-mute">
            Armed {ageLabel(ticket.createdAt, nowIso)} · thesis #{ticket.thesisId}
          </div>
        </div>
        <span
          className={cx(
            "shrink-0 rounded-full border px-2.5 py-1 font-mono text-[9.5px] uppercase leading-none tracking-[0.06em]",
            TICKET_TONE[ticket.status] ?? TICKET_TONE.CLOSED,
          )}
        >
          {TICKET_LABEL[ticket.status] ?? ticket.status}
        </span>
      </div>
      <h3 className="mt-3.5 font-display text-[17px] font-semibold leading-snug tracking-tight text-fg">
        {ticket.thesisTitle}
      </h3>
      <div className="mt-3 flex items-start gap-2 rounded-[14px] border border-[#f2ccd1] bg-[#fff5f5] px-3 py-2.5">
        <Target className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#d23c50]" />
        <p className="text-[11.5px] leading-snug text-[#8a3340]">
          <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-[#d23c50]">
            Breaks if{" "}
          </span>
          {ticket.wrongIf}
        </p>
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <span className="font-mono text-[10px] text-mute">Paper only · no order placed</span>
        <div className="flex items-center gap-2">
          <Link
            href={`/terminal?asset=${ticket.assetId}&thesis=${ticket.thesisId}`}
            className="inline-flex items-center gap-1 rounded-full border border-line px-3.5 py-2 text-[12px] font-medium text-fg transition hover:border-line2"
          >
            Open thesis <ArrowRight className="h-3 w-3" />
          </Link>
          <Link
            href="/portfolio?tab=paper"
            className="inline-flex items-center gap-1 rounded-full bg-[#5b48f5] px-3.5 py-2 text-[12px] font-semibold text-white transition hover:bg-[#4a38e0]"
          >
            Paper book
          </Link>
        </div>
      </div>
    </article>
  );
}

function EmptyMy({
  tab,
  onNew,
  onDiscover,
}: {
  tab: MyTab;
  onNew: () => void;
  onDiscover: () => void;
}) {
  const copy: Record<MyTab, { title: string; body: string; icon: typeof Bookmark }> = {
    all: {
      title: "No theses here yet",
      body: "Save an idea or create your own. It will be here when you come back.",
      icon: BookOpen,
    },
    saved: {
      title: "Nothing saved yet",
      body: "Tap the bookmark on any live thesis in Discover and it lands here — on this device.",
      icon: Bookmark,
    },
    created: {
      title: "No premises yet",
      body: "Write one sentence about the world and CRUX maps it to live Centaur theses.",
      icon: Sparkles,
    },
    following: {
      title: "You're not following a thesis yet",
      body: "Hit “Start with this idea” on a thesis, or connect your X to auto-follow theses your tracked account backs.",
      icon: FileText,
    },
    paper: {
      title: "No paper tickets yet",
      body: "Take a thesis to the Terminal, pass it through your gate and arm its wrong-if kill-switch. Paper only.",
      icon: Target,
    },
    archived: {
      title: "Nothing archived",
      body: "Archived theses and premises stay here so your working list stays clean.",
      icon: Archive,
    },
  };
  const c = copy[tab];
  const Icon = c.icon;
  return (
    <div className="rounded-[26px] border border-dashed border-line2 bg-panel/50 px-5 py-14 text-center">
      <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-[18px] border border-line bg-panel text-dim">
        <Icon className="h-6 w-6" strokeWidth={1.7} />
      </span>
      <h2 className="mt-5 font-display text-[22px] font-semibold tracking-tight text-fg">{c.title}</h2>
      <p className="mx-auto mt-2 max-w-[380px] text-[13px] leading-relaxed text-mute">{c.body}</p>
      <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
        {(tab === "all" || tab === "created") && (
          <button
            type="button"
            onClick={onNew}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#5b48f5] px-5 py-2.5 text-[13px] font-semibold text-white transition hover:bg-[#4a38e0]"
          >
            Create a thesis <Plus className="h-3.5 w-3.5" />
          </button>
        )}
        {tab === "following" && (
          <button
            type="button"
            onClick={onNew}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#5b48f5] px-5 py-2.5 text-[13px] font-semibold text-white transition hover:bg-[#4a38e0]"
          >
            State a belief <Sparkles className="h-3.5 w-3.5" />
          </button>
        )}
        <button
          type="button"
          onClick={onDiscover}
          className="inline-flex items-center gap-1.5 rounded-full border border-line px-5 py-2.5 text-[13px] font-medium text-fg transition hover:border-line2"
        >
          {tab === "paper" ? "Explore live theses" : "Browse Discover"}
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

export function ThesesClient({
  theses,
  tickets,
  nowIso,
  initialQuery = "",
  initialView = "discover",
  initialMyTab = "all",
}: {
  theses: FeedThesis[];
  tickets: PaperTicketLite[];
  nowIso: string;
  initialQuery?: string;
  initialView?: View;
  initialMyTab?: MyTab;
}) {
  const router = useRouter();
  const app = useAppState();
  const [view, setView] = useState<View>(initialView);
  const [myTab, setMyTab] = useState<MyTab>(initialMyTab);
  const [query, setQuery] = useState(initialQuery);
  const [composerText, setComposerText] = useState("");
  const [topic, setTopic] = useState<TopicFilter>("all");

  const byId = useMemo(() => new Map(theses.map((t) => [t.thesis.id, t])), [theses]);

  const topicCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const t of theses) {
      const id = topicForThesis(t.thesis, t.asset);
      counts[id] = (counts[id] ?? 0) + 1;
    }
    return counts;
  }, [theses]);

  const archivedSet = useMemo(() => new Set(app.archivedThesisIds), [app.archivedThesisIds]);
  const archivedCreatedSet = useMemo(
    () => new Set(app.archivedCreatedIds),
    [app.archivedCreatedIds],
  );

  const saved = useMemo(
    () =>
      app.savedThesisIds
        .map((id) => byId.get(id))
        .filter((t): t is FeedThesis => Boolean(t) && !archivedSet.has(t!.thesis.id)),
    [app.savedThesisIds, archivedSet, byId],
  );
  const followed = useMemo(
    () =>
      app.followedThesisIds
        .map((id) => byId.get(id))
        .filter((t): t is FeedThesis => Boolean(t) && !archivedSet.has(t!.thesis.id)),
    [app.followedThesisIds, archivedSet, byId],
  );
  const created = useMemo(
    () => app.created.filter((c) => !archivedCreatedSet.has(c.id)),
    [app.created, archivedCreatedSet],
  );
  const archivedCreated = useMemo(
    () => app.created.filter((c) => archivedCreatedSet.has(c.id)),
    [app.created, archivedCreatedSet],
  );
  const archivedLive = useMemo(
    () =>
      app.archivedThesisIds
        .map((id) => byId.get(id))
        .filter((t): t is FeedThesis => Boolean(t)),
    [app.archivedThesisIds, byId],
  );

  const activeFollowSet = useMemo(() => new Set(followed.map((f) => f.thesis.id)), [followed]);
  const allLive = useMemo(() => {
    const seen = new Set<number>();
    const out: FeedThesis[] = [];
    for (const entry of [...followed, ...saved]) {
      if (!seen.has(entry.thesis.id) && !archivedSet.has(entry.thesis.id)) {
        seen.add(entry.thesis.id);
        out.push(entry);
      }
    }
    return out;
  }, [followed, saved, archivedSet]);

  const myCounts: Record<MyTab, number> = {
    all: allLive.length + created.length + tickets.length,
    saved: saved.length,
    created: created.length,
    following: followed.length,
    paper: tickets.length,
    archived: archivedLive.length + archivedCreated.length,
  };

  const discoverList = useMemo(() => {
    const q = query;
    return theses
      .filter((t) => (topic === "all" ? true : topicForThesis(t.thesis, t.asset) === topic))
      .filter((t) => matchesQuery(t, q))
      .sort((a, b) => {
        const activeA = !a.thesis.end && (a.thesis.status === "active" || a.thesis.status === "emerging");
        const activeB = !b.thesis.end && (b.thesis.status === "active" || b.thesis.status === "emerging");
        if (activeA !== activeB) return activeA ? -1 : 1;
        return b.thesis.importance - a.thesis.importance;
      });
  }, [theses, topic, query]);

  const featured = useMemo(() => {
    if (query.trim() || topic !== "all") return null;
    return (
      theses.find(
        (t) => !t.thesis.end && (t.thesis.status === "active" || t.thesis.status === "emerging"),
      ) ?? theses[0] ?? null
    );
  }, [theses, query, topic]);

  const feedWithoutFeatured = featured
    ? discoverList.filter((t) => t.thesis.id !== featured.thesis.id)
    : discoverList;

  const myQuery = query.trim().toLowerCase();
  const myLive = (list: FeedThesis[]) =>
    list.filter((t) =>
      !myQuery
        ? true
        : `${t.asset.symbol} ${t.asset.name} ${t.thesis.title} ${t.thesis.statement}`
            .toLowerCase()
            .includes(myQuery),
    );
  const myCreated = (list: CreatedThesis[]) =>
    list.filter((c) =>
      !myQuery ? true : `${c.text} ${c.matchedSymbol ?? ""} ${c.matchedTitle ?? ""}`.toLowerCase().includes(myQuery),
    );
  const myTickets = tickets.filter((t) =>
    !myQuery ? true : `${t.assetSymbol} ${t.thesisTitle} ${t.wrongIf}`.toLowerCase().includes(myQuery),
  );

  function submitComposer() {
    const text = composerText.trim();
    openNewThesis(text);
    setComposerText("");
  }

  function openTerminal(href: string) {
    router.push(href);
  }

  const liveActionFor = (t: FeedThesis) =>
    activeFollowSet.has(t.thesis.id) ? ("unfollow" as const) : ("remove-saved" as const);

  return (
    <main className="mx-auto max-w-[1180px] px-4 pb-8 pt-4 sm:px-6 lg:px-8 lg:pt-7">
      {/* Page heading */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <MonoTag>Theses hub</MonoTag>
          <h1 className="mt-2 hidden font-display text-[28px] font-semibold leading-[1.08] tracking-[-0.025em] text-fg sm:text-[34px] lg:block">
            Theses
          </h1>
          <p className="mt-1.5 max-w-xl text-[13px] leading-relaxed text-dim">
            Discover what credible traders believe, see what would break it, or turn your own
            sentence into a live thesis.
          </p>
        </div>
        <button
          type="button"
          onClick={() => openNewThesis()}
          className="hidden items-center gap-1.5 rounded-full bg-[#5b48f5] px-4 py-2 text-[12.5px] font-semibold text-white transition hover:bg-[#4a38e0] active:scale-[0.98] lg:inline-flex"
        >
          <Plus className="h-3.5 w-3.5" /> New thesis
        </button>
      </div>

      {/* Discover / My theses + search */}
      <div className="mt-5 flex flex-col gap-2.5 sm:flex-row sm:items-center">
        <SegTabs<View>
          className="w-full sm:w-auto"
          items={[
            { key: "discover", label: "Discover" },
            { key: "my", label: "My theses" },
          ]}
          value={view}
          onChange={(next) => {
            setView(next);
            setQuery("");
          }}
        />
        <div className="flex h-[42px] flex-1 items-center gap-2.5 rounded-full border border-line bg-panel px-4 transition focus-within:border-line2">
          <Search className="h-4 w-4 shrink-0 text-mute" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={view === "discover" ? "Search theses, tickers, themes" : "Search my theses"}
            aria-label={view === "discover" ? "Search theses" : "Search my theses"}
            className="min-w-0 flex-1 bg-transparent text-[13px] text-fg outline-none placeholder:text-mute"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Clear search"
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-mute transition hover:bg-panel2 hover:text-fg"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* ================================ DISCOVER ================================ */}
      {view === "discover" && (
        <div className="mt-6">
          {/* What do you believe composer */}
          <section>
            <h2 className="font-display text-[26px] font-semibold leading-tight tracking-[-0.02em] text-fg sm:text-[30px]">
              What do you believe?
            </h2>
            <p className="mt-1.5 max-w-xl text-[13px] leading-relaxed text-dim">
              Describe an investment or a trade idea in plain words. CRUX maps it to live Centaur
              theses, shows who backs them and what would make them wrong.
            </p>
            <div className="mt-3.5 flex items-center gap-2 rounded-[22px] border border-line bg-panel py-2 pl-4 pr-2 transition focus-within:border-[#4a38e0]/45">
              <input
                value={composerText}
                onChange={(e) => setComposerText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && composerText.trim().length >= 3) {
                    e.preventDefault();
                    submitComposer();
                  }
                }}
                placeholder="Rate cuts are coming sooner than the market thinks…"
                aria-label="What do you believe?"
                className="min-w-0 flex-1 bg-transparent py-2 text-[14px] text-fg outline-none placeholder:text-mute"
              />
              <button
                type="button"
                onClick={submitComposer}
                disabled={composerText.trim().length < 3}
                aria-label="Show the trade"
                title="Show the trade"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#5b48f5] text-white transition hover:bg-[#4a38e0] active:scale-95 disabled:opacity-35"
              >
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </section>

          {/* Featured idea */}
          {featured && (
            <section className="mt-6">
              <div className="flex items-center justify-between gap-2">
                <MonoTag>Idea of the day · highest Centaur importance</MonoTag>
                <span className="font-mono text-[9.5px] uppercase tracking-[0.08em] text-mute">
                  {ageLabel(featured.thesis.lastSupportAt ?? featured.thesis.firstVoicedAt, nowIso)}
                </span>
              </div>
              <article className="relative mt-2.5 overflow-hidden rounded-[28px] border border-[#d3ccf5] bg-[linear-gradient(140deg,#f0edff_0%,#f8f7ff_52%,#f8f7ff_100%)] p-4 sm:p-6">
                <span
                  aria-hidden
                  className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-[#5b48f5]/[0.18] blur-3xl"
                />
                <div className="relative flex flex-wrap items-center gap-3">
                  <TickerAvatar symbol={featured.asset.symbol} size="md" />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-display text-[15px] font-semibold tracking-tight text-fg">
                        {featured.asset.symbol}
                      </span>
                      <span className="truncate font-mono text-[10.5px] text-mute">
                        {featured.asset.name}
                      </span>
                      <SideChip side={featured.thesis.side} />
                      <span className="rounded-full border border-line bg-[#f1efff] px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.08em] text-[#5b48f5]">
                        {TOPIC_LABEL[topicForThesis(featured.thesis, featured.asset)]}
                      </span>
                    </div>
                    <div className="mt-1 font-mono text-[9.5px] uppercase tracking-[0.08em] text-mute">
                      Thesis #{featured.thesis.id} · {featured.thesis.backerCount} backers ·{" "}
                      {featured.thesis.supportCounts?.voices ?? 0} voices
                    </div>
                  </div>
                </div>

                <h3 className="relative mt-4 max-w-3xl font-display text-[24px] font-semibold leading-[1.16] tracking-[-0.02em] text-fg sm:text-[30px]">
                  {featured.thesis.title}
                </h3>
                <p className="relative mt-2.5 max-w-2xl text-[13.5px] leading-relaxed text-dim">
                  {featured.thesis.statement}
                </p>

                <div className="relative mt-5 grid gap-2.5 md:grid-cols-2">
                  {featured.thesis.mustBeTrue && (
                    <div className="rounded-[18px] border border-line bg-[#f1efff] p-3.5">
                      <div className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-[#0a7a57]">
                        Must be true
                      </div>
                      <p className="mt-1.5 text-[12.5px] leading-relaxed text-fg/90">
                        {featured.thesis.mustBeTrue}
                      </p>
                    </div>
                  )}
                  {featured.thesis.wrongIf && (
                    <div className="rounded-[18px] border border-[#f0c9ce] bg-[#fff5f5]/80 p-3.5">
                      <div className="flex items-center gap-1.5 font-mono text-[9.5px] uppercase tracking-[0.14em] text-[#d23c50]">
                        <Target className="h-3 w-3" /> Wrong if · kill-switch trigger
                      </div>
                      <p className="mt-1.5 text-[12.5px] leading-relaxed text-[#8a3340]">
                        {featured.thesis.wrongIf}
                      </p>
                    </div>
                  )}
                </div>

                <div className="relative mt-5 flex flex-wrap items-center justify-between gap-3">
                  <span className="font-mono text-[10px] text-mute">
                    {featured.thesis.debate
                      ? "Has a live counter-thesis · open the debate in Terminal"
                      : "Structured Centaur thesis · live backers & citations"}
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={thesisHref(featured.asset.id, featured.thesis.id)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-line bg-[#f1efff] px-4 py-2.5 text-[12.5px] font-medium text-fg transition hover:border-line2"
                    >
                      Explore thesis <ArrowUpRight className="h-3.5 w-3.5" />
                    </Link>
                    <button
                      type="button"
                      onClick={() => {
                        const next = toggleFollowedThesis(featured.thesis.id);
                        if (next) {
                          showToast(`Following ${featured.asset.symbol} thesis`, {
                            detail: "Added to Theses → My theses → Following.",
                            tone: "ok",
                          });
                        }
                        router.push(thesisHref(featured.asset.id, featured.thesis.id));
                      }}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#5b48f5] px-4 py-2.5 text-[12.5px] font-semibold text-white transition hover:bg-[#4a38e0] active:scale-[0.98]"
                    >
                      Start with this idea <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </article>
            </section>
          )}

          {/* Discover list with topic tabs */}
          <section className="mt-7">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <MonoTag>Discover theses</MonoTag>
                <h2 className="mt-1.5 font-display text-[22px] font-semibold tracking-[-0.015em] text-fg">
                  Live ideas from tracked traders
                </h2>
              </div>
              <span className="pb-1 font-mono text-[10px] text-mute">
                {discoverList.length} live · sorted by Centaur importance
              </span>
            </div>

            <div className="no-scrollbar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1 sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0">
              <Pill active={topic === "all"} onClick={() => setTopic("all")}>
                All topics <span className="font-mono text-[10px] opacity-60">{theses.length}</span>
              </Pill>
              {TOPICS.filter((t) => (topicCounts[t.id] ?? 0) > 0).map((t) => (
                <Pill key={t.id} active={topic === t.id} onClick={() => setTopic(t.id)}>
                  {t.label}
                  <span className="font-mono text-[10px] opacity-60">{topicCounts[t.id]}</span>
                </Pill>
              ))}
            </div>

            {discoverList.length === 0 ? (
              <div className="mt-4 rounded-[26px] border border-dashed border-line2 bg-panel/50 px-5 py-12 text-center">
                <h3 className="font-display text-[19px] font-semibold text-fg">
                  No theses match that search
                </h3>
                <p className="mx-auto mt-1.5 max-w-sm text-[13px] leading-relaxed text-mute">
                  Try a ticker, a theme like “memory” or “rates”, or clear the filters.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setQuery("");
                    setTopic("all");
                  }}
                  className="mt-4 rounded-full border border-line px-4 py-2 text-[12.5px] font-medium text-fg transition hover:border-line2"
                >
                  Clear filters
                </button>
              </div>
            ) : (
              <div className="mt-3 grid gap-3 xl:grid-cols-2">
                {feedWithoutFeatured.map(({ thesis, asset, item }) => (
                  <ThesisCard
                    key={thesis.id}
                    thesis={thesis}
                    asset={asset}
                    item={item}
                    nowIso={nowIso}
                    variant="feed"
                  />
                ))}
              </div>
            )}
            {featured && feedWithoutFeatured.length === 0 && (
              <p className="mt-3 text-center font-mono text-[10.5px] text-mute">
                That&apos;s the only live thesis matching this view.
              </p>
            )}
          </section>
        </div>
      )}

      {/* ================================ MY THESES ================================ */}
      {view === "my" && (
        <div className="mt-6">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="font-display text-[26px] font-semibold leading-tight tracking-[-0.02em] text-fg sm:text-[30px]">
                My theses
              </h2>
              <p className="mt-1 text-[12.5px] text-mute">
                {myCounts.all} item{myCounts.all === 1 ? "" : "s"} saved on this device · never
                leaves your browser
              </p>
            </div>
            <button
              type="button"
              onClick={() => openNewThesis()}
              className="inline-flex items-center gap-1.5 rounded-full border border-line bg-panel px-4 py-2 text-[12.5px] font-semibold text-fg transition hover:border-line2"
            >
              <Plus className="h-3.5 w-3.5" /> New thesis
            </button>
          </div>

          <UnderlineTabs<MyTab>
            className="mt-4"
            items={MY_TABS.map((t) => ({ key: t.key, label: t.label, count: myCounts[t.key] }))}
            value={myTab}
            onChange={setMyTab}
          />

          <div className="mt-4">
            {myTab === "all" && myCounts.all === 0 && (
              <EmptyMy tab="all" onNew={() => openNewThesis()} onDiscover={() => setView("discover")} />
            )}
            {myTab === "all" && myCounts.all > 0 && (
              <div className="space-y-4">
                {myCreated(created).length > 0 && (
                  <div className="space-y-3">
                    <MonoTag>Your premises</MonoTag>
                    {myCreated(created).map((c) => (
                      <PremiseCard key={c.id} item={c} nowIso={nowIso} onOpenTerminal={openTerminal} />
                    ))}
                  </div>
                )}
                {myLive(allLive).length > 0 && (
                  <div>
                    <MonoTag>Theses you save or follow</MonoTag>
                    <div className="mt-2 grid gap-3 xl:grid-cols-2">
                      {myLive(allLive).map(({ thesis, asset, item }) => (
                        <ThesisCard
                          key={thesis.id}
                          thesis={thesis}
                          asset={asset}
                          item={item}
                          nowIso={nowIso}
                          variant="my"
                          myAction={liveActionFor(byId.get(thesis.id) ?? ({ thesis, asset, item } as FeedThesis))}
                        />
                      ))}
                    </div>
                  </div>
                )}
                {myTickets.length > 0 && (
                  <div>
                    <MonoTag>Paper tickets</MonoTag>
                    <div className="mt-2 grid gap-3 xl:grid-cols-2">
                      {myTickets.map((t) => (
                        <TicketCard key={t.id} ticket={t} nowIso={nowIso} />
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {myTab === "saved" &&
              (saved.length === 0 ? (
                <EmptyMy tab="saved" onNew={() => openNewThesis()} onDiscover={() => setView("discover")} />
              ) : (
                <div className="grid gap-3 xl:grid-cols-2">
                  {myLive(saved).map(({ thesis, asset, item }) => (
                    <ThesisCard
                      key={thesis.id}
                      thesis={thesis}
                      asset={asset}
                      item={item}
                      nowIso={nowIso}
                      variant="my"
                      myAction="remove-saved"
                    />
                  ))}
                </div>
              ))}

            {myTab === "following" &&
              (followed.length === 0 ? (
                <EmptyMy tab="following" onNew={() => openNewThesis()} onDiscover={() => setView("discover")} />
              ) : (
                <div className="grid gap-3 xl:grid-cols-2">
                  {myLive(followed).map(({ thesis, asset, item }) => (
                    <ThesisCard
                      key={thesis.id}
                      thesis={thesis}
                      asset={asset}
                      item={item}
                      nowIso={nowIso}
                      variant="my"
                      myAction="unfollow"
                    />
                  ))}
                </div>
              ))}

            {myTab === "created" &&
              (created.length === 0 ? (
                <EmptyMy tab="created" onNew={() => openNewThesis()} onDiscover={() => setView("discover")} />
              ) : (
                <div className="grid gap-3 xl:grid-cols-2">
                  {myCreated(created).map((c) => (
                    <PremiseCard key={c.id} item={c} nowIso={nowIso} onOpenTerminal={openTerminal} />
                  ))}
                </div>
              ))}

            {myTab === "paper" &&
              (tickets.length === 0 ? (
                <EmptyMy tab="paper" onNew={() => openNewThesis()} onDiscover={() => setView("discover")} />
              ) : (
                <div className="grid gap-3 xl:grid-cols-2">
                  {myTickets.map((t) => (
                    <TicketCard key={t.id} ticket={t} nowIso={nowIso} />
                  ))}
                </div>
              ))}

            {myTab === "archived" &&
              (archivedLive.length + archivedCreated.length === 0 ? (
                <EmptyMy tab="archived" onNew={() => openNewThesis()} onDiscover={() => setView("discover")} />
              ) : (
                <div className="space-y-4">
                  {archivedCreated.length > 0 && (
                    <div className="grid gap-3 xl:grid-cols-2">
                      {myCreated(archivedCreated).map((c) => (
                        <PremiseCard key={c.id} item={c} nowIso={nowIso} archived />
                      ))}
                    </div>
                  )}
                  {archivedLive.length > 0 && (
                    <div className="grid gap-3 xl:grid-cols-2">
                      {archivedLive.map(({ thesis, asset, item }) => (
                        <ThesisCard
                          key={thesis.id}
                          thesis={thesis}
                          asset={asset}
                          item={item}
                          nowIso={nowIso}
                          variant="my"
                          myAction="restore-archive"
                        />
                      ))}
                    </div>
                  )}
                </div>
              ))}
          </div>
        </div>
      )}
    </main>
  );
}
