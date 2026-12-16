"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  ArrowUpRight,
  Bookmark,
  Target,
  Users,
} from "lucide-react";
import {
  toggleArchivedThesis,
  toggleFollowedThesis,
  toggleSavedThesis,
  useAppState,
} from "@/lib/app-store";
import { fmtCompact, fmtPct, isNum } from "@/lib/format";
import {
  ageLabel,
  openReturnFor,
  primarySignalLine,
  thesisHref,
  topicForThesis,
  TOPIC_LABEL,
} from "@/lib/thesis-view";
import { showToast } from "@/lib/toast-store";
import type { AssetInfo, AssetSignals, MarketRegime, ThesisSummary } from "@/lib/types";
import { cx } from "@/components/ui";
import { RegimeTag, SideChip, TickerAvatar } from "./primitives";

export type ThesisCardMyAction =
  | "remove-saved"
  | "unfollow"
  | "restore-archive"
  | "follow"
  | "save"
  | null;

export function ThesisCard({
  thesis,
  asset,
  item,
  nowIso,
  variant = "feed",
  myAction = null,
  showBookmark = true,
}: {
  thesis: ThesisSummary;
  asset: AssetInfo;
  item?: { regime: { regime: MarketRegime }; signals: AssetSignals } | null;
  nowIso: string;
  variant?: "feed" | "compact" | "my";
  myAction?: ThesisCardMyAction;
  showBookmark?: boolean;
}) {
  const router = useRouter();
  const app = useAppState();
  const saved = app.savedThesisIds.includes(thesis.id);
  const topicId = topicForThesis(thesis, asset);
  const topicLabel = TOPIC_LABEL[topicId];
  const href = thesisHref(asset.id, thesis.id);
  const age = ageLabel(thesis.lastSupportAt ?? thesis.firstVoicedAt, nowIso);
  const live = !thesis.end && (thesis.status === "active" || thesis.status === "emerging");
  const openReturn = item ? openReturnFor(item.signals) : null;
  const signalLine = item ? primarySignalLine(item) : null;
  const voices = thesis.supportCounts?.voices ?? 0;

  function onBookmark(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    const next = toggleSavedThesis(thesis.id);
    showToast(next ? "Saved to My theses" : "Removed from Saved", {
      detail: `${asset.symbol} · ${thesis.title}`,
      tone: next ? "ok" : "default",
    });
  }

  function onStart() {
    const followedNow = toggleFollowedThesis(thesis.id);
    if (followedNow) {
      showToast(`Following ${asset.symbol} thesis`, {
        detail: "It now lives in Theses → My theses → Following.",
        tone: "ok",
      });
    }
    router.push(href);
  }

  function onMyAction() {
    if (!myAction) return;
    if (myAction === "remove-saved") {
      toggleSavedThesis(thesis.id);
      showToast("Removed from Saved");
    } else if (myAction === "unfollow") {
      toggleFollowedThesis(thesis.id);
      showToast("Unfollowed thesis");
    } else if (myAction === "restore-archive") {
      toggleArchivedThesis(thesis.id);
      showToast("Restored to My theses");
    } else if (myAction === "follow") {
      const next = toggleFollowedThesis(thesis.id);
      showToast(next ? `Following ${asset.symbol}` : `Unfollowed ${asset.symbol}`);
    } else if (myAction === "save") {
      const next = toggleSavedThesis(thesis.id);
      showToast(next ? "Saved to My theses" : "Removed from Saved");
    }
  }

  if (variant === "compact") {
    return (
      <Link
        href={href}
        className="flex items-start gap-3 rounded-[18px] border border-line bg-panel p-3.5 transition hover:border-line2 hover:bg-panel2"
      >
        <TickerAvatar symbol={asset.symbol} size="sm" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-display text-[13px] font-semibold text-fg">{asset.symbol}</span>
            <span className="truncate font-mono text-[10px] text-mute">{asset.name}</span>
            <SideChip side={thesis.side} />
            <span className="font-mono text-[9.5px] text-mute">· {age}</span>
          </div>
          <p className="mt-1 line-clamp-2 text-[12.5px] font-medium leading-snug text-fg">
            {thesis.title}
          </p>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-2 text-[10.5px] text-mute">
            <span>{topicLabel}</span>
            <span>·</span>
            <span>{fmtCompact(thesis.backerCount)} backers</span>
            {live && (
              <>
                <span>·</span>
                <span className="text-[#83deb7]">live thesis</span>
              </>
            )}
          </div>
        </div>
        <ArrowUpRight className="mt-1 h-3.5 w-3.5 shrink-0 text-mute" />
      </Link>
    );
  }

  return (
    <article
      className={cx(
        "group relative flex flex-col overflow-hidden rounded-[24px] border border-line bg-panel p-4 transition hover:border-line2 sm:p-5",
        variant === "my" && "bg-[#111112]",
      )}
    >
      {/* Header */}
      <div className="flex items-start gap-3">
        <TickerAvatar symbol={asset.symbol} size="md" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <Link
              href={href}
              className="font-display text-[14.5px] font-semibold leading-none tracking-tight text-fg hover:text-[#f2c97d]"
            >
              {asset.symbol}
            </Link>
            <span className="truncate font-mono text-[10.5px] text-mute">{asset.name}</span>
            <SideChip side={thesis.side} />
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[10.5px] text-mute">
            <span className="font-mono uppercase tracking-[0.08em] text-[#c7a468]">{topicLabel}</span>
            <span className="text-mute/50">·</span>
            <span>{age}</span>
            {thesis.horizon && (
              <>
                <span className="text-mute/50">·</span>
                <span className="capitalize">{thesis.horizon}</span>
              </>
            )}
            {!live && (
              <span className="rounded-full border border-line bg-panel2 px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.08em] text-mute">
                {thesis.status}
              </span>
            )}
          </div>
        </div>
        {showBookmark && variant !== "my" && (
          <button
            type="button"
            onClick={onBookmark}
            aria-label={saved ? "Save thesis" : "Save or remove thesis"}
            title="Save to My theses"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-line bg-[#0e0e10] text-mute transition hover:border-line2 hover:text-fg active:scale-95"
          >
            <Bookmark className={cx("h-3.5 w-3.5", saved && "fill-[#f2c97d] text-[#f2c97d]")} />
          </button>
        )}
      </div>

      {/* Claim */}
      <Link href={href} className="mt-3.5 block">
        <h3 className="font-display text-[18px] font-semibold leading-[1.28] tracking-[-0.01em] text-fg transition group-hover:text-white sm:text-[19px]">
          {thesis.title}
        </h3>
      </Link>
      <p className="mt-2 line-clamp-2 text-[12.5px] leading-relaxed text-dim">{thesis.statement}</p>

      {/* Evidence */}
      {(item || signalLine) && (
        <div className="mt-3.5 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-[14px] border border-line/70 bg-[#0e0e10] px-3 py-2.5">
          {item && <RegimeTag regime={item.regime.regime} short />}
          {isNum(openReturn) && (
            <span
              className={cx(
                "font-mono text-[11px] font-semibold",
                openReturn >= 0 ? "text-[#83deb7]" : "text-[#ff9c96]",
              )}
            >
              {fmtPct(openReturn, 1)} open return
            </span>
          )}
          {signalLine && (
            <span className="min-w-0 flex-1 truncate font-mono text-[10px] text-mute" title={signalLine}>
              {signalLine}
            </span>
          )}
        </div>
      )}

      {/* Wrong-if */}
      {thesis.wrongIf && (
        <div className="mt-3 flex items-start gap-2 rounded-[14px] border border-[#362326] bg-[#1a1213] px-3 py-2.5">
          <Target className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#ff9c96]" />
          <p className="min-w-0 text-[11.5px] leading-snug text-[#e2b9b5]">
            <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-[#ff9c96]">
              Breaks if{" "}
            </span>
            <span className="line-clamp-2">{thesis.wrongIf}</span>
          </p>
        </div>
      )}

      {/* Footer */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 pt-0.5">
        <div className="flex items-center gap-3 font-mono text-[10px] text-mute">
          <span className="inline-flex items-center gap-1.5">
            <Users className="h-3 w-3" /> {fmtCompact(thesis.backerCount)} backers
          </span>
          {voices > 0 && <span>{fmtCompact(voices)} voices</span>}
        </div>

        {variant === "my" ? (
          <div className="flex items-center gap-2">
            <Link
              href={href}
              className="inline-flex items-center gap-1 rounded-full border border-line px-3.5 py-2 text-[12px] font-medium text-fg transition hover:border-line2"
            >
              Explore <ArrowRight className="h-3 w-3" />
            </Link>
            {myAction && (
              <button
                type="button"
                onClick={onMyAction}
                className="inline-flex items-center gap-1 rounded-full border border-line px-3.5 py-2 text-[12px] font-medium text-dim transition hover:border-[#4a3c25] hover:text-[#f2c97d]"
              >
                {myAction === "remove-saved" && "Remove"}
                {myAction === "unfollow" && "Unfollow"}
                {myAction === "restore-archive" && "Restore"}
                {myAction === "follow" && "Follow"}
                {myAction === "save" && "Save"}
              </button>
            )}
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <Link
              href={href}
              className="hidden items-center gap-1 rounded-full px-2 py-2 text-[12px] font-medium text-dim transition hover:text-fg sm:inline-flex"
            >
              Explore thesis <ArrowUpRight className="h-3 w-3" />
            </Link>
            <button
              type="button"
              onClick={onStart}
              className="inline-flex items-center gap-1.5 rounded-full border border-line bg-[#0e0e10] px-3.5 py-2 text-[12px] font-semibold text-fg transition hover:border-[#f2ede3] hover:bg-[#f2ede3] hover:text-[#111112] active:scale-[0.98]"
            >
              Start with this idea <ArrowRight className="h-3 w-3" />
            </button>
          </div>
        )}
      </div>
    </article>
  );
}
