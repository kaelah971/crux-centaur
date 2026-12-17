"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  Bookmark,
  Check,
  ChevronRight,
  Crosshair,
  RefreshCw,
  RotateCcw,
  Settings2,
  ShieldCheck,
  Sparkles,
  Target,
} from "lucide-react";
import { GuardrailControls } from "@/components/GuardrailControls";
import { LedgerClient } from "@/components/LedgerClient";
import { WatchbookClient } from "@/components/WatchbookClient";
import { BookMonitor } from "./BookMonitor";
import { TrackRecordPanel } from "./TrackRecordPanel";
import { BacktestPanel } from "./BacktestPanel";
import { HoldingsPanel } from "./HoldingsPanel";
import { RulesCurvePanel } from "./RulesCurvePanel";
import { TraderReplayPanel } from "./TraderReplayPanel";
import { openAlerts } from "@/lib/ui-store";
import {
  reopenOnboarding,
  toggleSavedAsset,
  useAppState,
} from "@/lib/app-store";
import { fmtCompact, fmtPct, fmtPercentPlain, isNum } from "@/lib/format";
import { rulesLabel, rulesSummary, resetRules, saveRules, useRules } from "@/lib/rules-store";
import { MARKETS, TOPICS, thesisHref } from "@/lib/thesis-view";
import { showToast } from "@/lib/toast-store";
import { openNewThesis, openXConnect } from "@/lib/ui-store";
import type {
  LedgerPageData,
  RuleSuggestion,
  SuggestResponse,
  WatchbookTicket,
} from "@/lib/types";
import { cx } from "@/components/ui";
import {
  Avatar,
  MonoTag,
  RegimeTag,
  SideChip,
  TickerAvatar,
  UnderlineTabs,
  XGlyph,
} from "./primitives";
import { ThesisCard } from "./ThesisCard";
import type { FeedThesis, SearchAsset } from "@/lib/feed";

export type PortfolioTab =
  | "paper"
  | "holdings"
  | "track"
  | "replay"
  | "watchlist"
  | "rules"
  | "ledger";

const TABS: { key: PortfolioTab; label: string }[] = [
  { key: "paper", label: "Paper portfolio" },
  { key: "holdings", label: "Holdings check" },
  { key: "track", label: "Track record" },
  { key: "replay", label: "Trader replay" },
  { key: "watchlist", label: "Watchlist" },
  { key: "rules", label: "Rules" },
  { key: "ledger", label: "Decision log" },
];

export function PortfolioClient({
  ledgerData,
  tickets,
  theses,
  assets,
  initialTab,
  initialSymbol = "",
  nowIso,
  radarError,
}: {
  ledgerData: LedgerPageData;
  tickets: WatchbookTicket[];
  theses: FeedThesis[];
  assets: SearchAsset[];
  initialTab: PortfolioTab;
  initialSymbol?: string;
  nowIso: string;
  radarError: string | null;
}) {
  const app = useAppState();
  const rules = useRules();
  const profile = app.profile;
  const [tab, setTab] = useState<PortfolioTab>(initialTab);
  const [suggestions, setSuggestions] = useState<RuleSuggestion[] | null>(null);
  const [suggestError, setSuggestError] = useState<string | null>(null);
  const [evaluated, setEvaluated] = useState<number>(0);
  const [suggestNonce, setSuggestNonce] = useState(0);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const requestKey = `${JSON.stringify(rules.policy)}|${suggestNonce}`;
  // Derived loading/error state: no synchronous setState in the effect body.
  const suggestState: "idle" | "loading" | "done" | "error" =
    tab !== "watchlist"
      ? "idle"
      : loadedKey !== requestKey
        ? "loading"
        : suggestError
          ? "error"
          : "done";

  // Lazy-load rule-matched live theses when watching the Watchlist tab. Re-runs whenever
  // saved rules change; 60s server cache keeps this cheap.
  useEffect(() => {
    if (tab !== "watchlist") return;
    const ctrl = new AbortController();
    const key = requestKey;
    fetch("/api/suggest", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ policy: rules.policy }),
      signal: ctrl.signal,
    })
      .then(async (res) => {
        const json = await res.json().catch(() => null);
        if (!res.ok) throw new Error(json?.error?.message ?? `Request failed (HTTP ${res.status}).`);
        return json as SuggestResponse;
      })
      .then((data) => {
        setSuggestions(Array.isArray(data.suggestions) ? data.suggestions : []);
        setEvaluated(typeof data.evaluated === "number" ? data.evaluated : 0);
        setSuggestError(null);
        setLoadedKey(key);
      })
      .catch((err: unknown) => {
        if ((err as { name?: string })?.name === "AbortError") return;
        setSuggestError(err instanceof Error ? err.message : "Could not load matched ideas.");
        setLoadedKey(key);
      });
    return () => ctrl.abort();
  }, [tab, requestKey, rules.policy]);

  function selectTab(next: PortfolioTab) {
    setTab(next);
    try {
      const url = new URL(window.location.href);
      url.searchParams.set("tab", next);
      window.history.replaceState(null, "", url.toString());
    } catch {
      // ignore history failures
    }
  }

  const savedAssets = useMemo(
    () =>
      app.savedAssetIds
        .map((id) => assets.find((a) => a.id === id))
        .filter((a): a is SearchAsset => Boolean(a)),
    [app.savedAssetIds, assets],
  );

  const byThesisId = useMemo(() => new Map(theses.map((t) => [t.thesis.id, t])), [theses]);
  const archivedThesis = useMemo(() => new Set(app.archivedThesisIds), [app.archivedThesisIds]);
  const savedTheses = useMemo(
    () =>
      app.savedThesisIds
        .map((id) => byThesisId.get(id))
        .filter((t): t is FeedThesis => Boolean(t) && !archivedThesis.has(t!.thesis.id)),
    [app.savedThesisIds, archivedThesis, byThesisId],
  );
  const followedTheses = useMemo(
    () =>
      app.followedThesisIds
        .map((id) => byThesisId.get(id))
        .filter((t): t is FeedThesis => Boolean(t) && !archivedThesis.has(t!.thesis.id)),
    [app.followedThesisIds, archivedThesis, byThesisId],
  );
  const combinedTheses = useMemo(() => {
    const seen = new Set<number>();
    const out: FeedThesis[] = [];
    for (const t of [...followedTheses, ...savedTheses]) {
      if (seen.has(t.thesis.id)) continue;
      seen.add(t.thesis.id);
      out.push(t);
    }
    return out;
  }, [followedTheses, savedTheses]);

  const tabs = TABS.map((t) => ({
    ...t,
    count:
      t.key === "paper" || t.key === "track"
        ? tickets.length
        : t.key === "watchlist"
          ? savedAssets.length + combinedTheses.length + (suggestions?.length ?? 0) || undefined
          : t.key === "ledger"
            ? ledgerData.entries.length
            : undefined,
  }));

  return (
    <main className="mx-auto max-w-[1180px] px-4 pb-8 pt-4 sm:px-6 lg:px-8 lg:pt-7">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <MonoTag>{tab === "holdings" ? "Holdings check" : "Portfolio"}</MonoTag>
          <h1 className="mt-2 hidden font-display text-[28px] font-semibold leading-[1.08] tracking-[-0.025em] text-fg sm:text-[34px] lg:block">
            {tab === "holdings" ? "Holdings" : "Portfolio"}
          </h1>
        </div>
        <div className="hidden items-center gap-2 lg:flex">
          <Link
            href="/terminal"
            className="inline-flex items-center gap-1.5 rounded-full border border-line bg-panel px-4 py-2 text-[12.5px] font-medium text-fg transition hover:border-line2"
          >
            Open Terminal <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
          <button
            type="button"
            onClick={() => openNewThesis()}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#5b48f5] px-4 py-2 text-[12.5px] font-semibold text-white transition hover:bg-[#4a38e0]"
          >
            <Sparkles className="h-3.5 w-3.5 text-white" /> State a belief
          </button>
        </div>
      </div>

      <UnderlineTabs<PortfolioTab>
        className="mt-5"
        items={tabs}
        value={tab}
        onChange={selectTab}
      />

      {/* ================================ PAPER BOOK ================================ */}
      {tab === "paper" && (
        <div className="mt-4 space-y-4">
          <BookMonitor onOpenAlerts={openAlerts} />
          <div className="flex flex-wrap items-start gap-3 rounded-[22px] border border-[#d3ccf5] bg-[linear-gradient(140deg,#f3f0ff_0%,#ffffff_75%)] px-4 py-3.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#d9d3f5] bg-[#f0edff] text-[#5b48f5]">
              <ShieldCheck className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-[13px] font-semibold text-fg">
                Paper portfolio · paper only
              </div>
              <p className="mt-0.5 text-[12px] leading-relaxed text-mute">
                Sync live re-reads Centaur. Stress-test models backer exits. Mark an exit when the
                invalidation rule is met. Nothing here places an order.
              </p>
            </div>
          </div>
          <WatchbookClient initialTickets={tickets} embedded />
        </div>
      )}

      {/* ============================== HOLDINGS CHECK ============================== */}
      {tab === "holdings" && (
        <div className="mt-4 space-y-4">
          <HoldingsPanel initialSymbol={initialSymbol} />
        </div>
      )}

      {/* ============================== TRADER REPLAY ============================== */}
      {tab === "replay" && (
        <div className="mt-4 space-y-4">
          <TraderReplayPanel />
        </div>
      )}

      {/* =============================== TRACK RECORD =============================== */}
      {tab === "track" && (
        <div className="mt-4 space-y-5">
          <RulesCurvePanel />
          <Link
            href="/portfolio?tab=holdings"
            className="flex flex-wrap items-center justify-between gap-2 rounded-[20px] border border-line bg-[linear-gradient(140deg,#f7f5ff_0%,#ffffff_70%)] px-4 py-3 transition hover:border-line2"
          >
            <span className="flex items-center gap-2.5 text-[13px] font-medium text-fg">
              <span className="flex h-8 w-8 items-center justify-center rounded-full border border-line bg-white text-[#5b48f5]">
                <Crosshair className="h-3.5 w-3.5" />
              </span>
              Holding something? Check the live reason behind it.
            </span>
            <span className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-[#5b48f5]">
              Why do I still hold this? <ArrowUpRight className="h-3.5 w-3.5" />
            </span>
          </Link>
          <TrackRecordPanel />
          <BacktestPanel />
        </div>
      )}

      {/* ================================ WATCHLIST ================================ */}
      {tab === "watchlist" && (
        <div className="mt-4 space-y-6">
          {/* Rules bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[20px] border border-line bg-panel px-4 py-3">
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <span className="rounded-full border border-[#d9d3f5] bg-[#f0edff] px-2.5 py-1 font-mono text-[9.5px] uppercase tracking-[0.08em] text-[#5b48f5]">
                {rulesLabel(rules.presetId)} rules
              </span>
              <span className="truncate text-[12px] text-mute">{rulesSummary(rules.policy)}</span>
            </div>
            <button
              type="button"
              onClick={() => selectTab("rules")}
              className="inline-flex shrink-0 items-center gap-1 text-[12px] font-medium text-[#5b48f5] hover:underline"
            >
              Tune rules <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Matched to your rules */}
          <section>
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <MonoTag>Matched to your rules</MonoTag>
                <h2 className="mt-1.5 font-display text-[22px] font-semibold tracking-[-0.015em] text-fg">
                  Live theses passing {rulesLabel(rules.presetId)}
                </h2>
              </div>
              <div className="flex items-center gap-2 pb-1">
                {suggestState === "done" && (
                  <span className="font-mono text-[10px] text-mute">
                    {evaluated} evaluated · {suggestions?.length ?? 0} passing
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => setSuggestNonce((n) => n + 1)}
                  disabled={suggestState === "loading"}
                  aria-label="Refresh matched ideas"
                  title="Refresh matched ideas"
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-line text-mute transition hover:border-line2 hover:text-fg disabled:opacity-50"
                >
                  <RefreshCw className={cx("h-3.5 w-3.5", suggestState === "loading" && "animate-spin")} />
                </button>
              </div>
            </div>

            <div className="mt-3">
              {suggestState === "loading" && (
                <div className="grid gap-3 md:grid-cols-2">
                  {[0, 1, 2].map((i) => (
                    <div
                      key={i}
                      className="h-[132px] animate-pulse rounded-[22px] border border-line bg-panel"
                    />
                  ))}
                </div>
              )}
              {suggestState === "error" && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-[22px] border border-[#f1c9cd] bg-[#fff5f5] px-4 py-4">
                  <p className="min-w-0 flex-1 text-[12.5px] leading-relaxed text-[#a8283c]">
                    Could not evaluate live theses right now: {suggestError ?? "request failed"}.
                  </p>
                  <button
                    type="button"
                    onClick={() => setSuggestNonce((n) => n + 1)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-line px-3.5 py-2 text-[12px] font-medium text-fg transition hover:border-line2"
                  >
                    <RefreshCw className="h-3.5 w-3.5" /> Retry
                  </button>
                </div>
              )}
              {suggestState === "done" && (suggestions?.length ?? 0) === 0 && (
                <div className="rounded-[22px] border border-dashed border-line2 bg-panel/50 px-5 py-8 text-center">
                  <p className="font-display text-[17px] font-semibold text-fg">
                    No live thesis passes {rulesLabel(rules.presetId)} right now
                  </p>
                  <p className="mx-auto mt-1.5 max-w-md text-[12.5px] leading-relaxed text-mute">
                    CRUX checked the top {evaluated} live candidates against your saved guardrails.
                    Try Explorer or loosen a threshold — the list updates instantly.
                  </p>
                  <button
                    type="button"
                    onClick={() => selectTab("rules")}
                    className="mt-4 rounded-full bg-[#5b48f5] px-4 py-2.5 text-[12.5px] font-semibold text-white transition hover:bg-[#4a38e0]"
                  >
                    Tune rules
                  </button>
                </div>
              )}
              {suggestState === "done" && (suggestions?.length ?? 0) > 0 && (
                <div className="grid gap-3 md:grid-cols-2">
                  {(suggestions ?? []).map((s) => (
                    <article
                      key={`${s.assetId}-${s.thesisId}`}
                      className="flex flex-col rounded-[22px] border border-line bg-panel p-4 transition hover:border-line2"
                    >
                      <div className="flex items-start gap-3">
                        <TickerAvatar symbol={s.symbol} size="sm" />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-display text-[13.5px] font-semibold text-fg">
                              {s.symbol}
                            </span>
                            <span className="truncate font-mono text-[10px] text-mute">{s.name}</span>
                            <SideChip side={s.side} />
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-1.5">
                            <RegimeTag regime={s.regime} short />
                            <span className="inline-flex items-center gap-1 rounded-full border border-[#bfe7d6] bg-[#eefbf5] px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.08em] text-[#0a7a57]">
                              <Check className="h-2.5 w-2.5" /> Passes
                            </span>
                          </div>
                        </div>
                      </div>
                      <h3 className="mt-3 font-display text-[15.5px] font-semibold leading-snug tracking-tight text-fg">
                        {s.title}
                      </h3>
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 pt-1">
                        <span className="font-mono text-[10px] text-mute">
                          {s.leadBackerName
                            ? `Lead ${s.leadBackerName} · ${
                                isNum(s.leadWinRatePct) ? `${fmtPercentPlain(s.leadWinRatePct, 1)} win` : "win —"
                              } · ${s.leadSampleSize ?? "—"} scored`
                            : "No lead track record"}
                        </span>
                        <Link
                          href={`/terminal?asset=${s.assetId}&thesis=${s.thesisId}&tab=gate&open=1`}
                          className="inline-flex shrink-0 items-center gap-1 rounded-full border border-line px-3 py-1.5 text-[11.5px] font-semibold text-fg transition hover:border-[#5b48f5] hover:bg-[#5b48f5] hover:text-white"
                        >
                          Open gate <ArrowRight className="h-3 w-3" />
                        </Link>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* Saved assets */}
          <section>
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <MonoTag>Watchlist assets</MonoTag>
                <h2 className="mt-1.5 font-display text-[20px] font-semibold tracking-[-0.015em] text-fg">
                  Assets you&apos;re watching
                </h2>
              </div>
              <Link
                href="/terminal"
                className="inline-flex items-center gap-1 pb-1 text-[12.5px] font-medium text-dim transition hover:text-fg"
              >
                Add from Terminal <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            {savedAssets.length === 0 ? (
              <div className="mt-3 rounded-[22px] border border-dashed border-line2 bg-panel/50 px-4 py-6 text-center">
                <p className="text-[13px] font-medium text-fg">No assets pinned yet</p>
                <p className="mx-auto mt-1 max-w-md text-[12px] leading-relaxed text-mute">
                  Open any setup in the Terminal and press Watch. {radarError ? "Live assets are temporarily unavailable; pinned assets will reappear once loaded." : ""}
                </p>
              </div>
            ) : (
              <div className="mt-3 grid gap-2 lg:grid-cols-2">
                {savedAssets.map((a) => (
                  <div
                    key={a.id}
                    className="flex items-center gap-3 rounded-[18px] border border-line bg-panel p-3.5 transition hover:border-line2"
                  >
                    <Link
                      href={a.thesisId ? thesisHref(a.id, a.thesisId) : `/terminal?asset=${a.id}`}
                      className="flex min-w-0 flex-1 items-center gap-3"
                    >
                      <TickerAvatar symbol={a.symbol} size="sm" />
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          <span className="font-display text-[13.5px] font-semibold text-fg">
                            {a.symbol}
                          </span>
                          <span className="truncate font-mono text-[10px] text-mute">{a.name}</span>
                          <RegimeTag regime={a.regime} short />
                        </span>
                        <span className="mt-1 block truncate text-[11.5px] text-dim">
                          {a.signalLine}
                        </span>
                      </span>
                      <span
                        className={cx(
                          "hidden shrink-0 font-mono text-[11.5px] font-semibold sm:block",
                          !isNum(a.openReturn) ? "text-mute" : a.openReturn >= 0 ? "text-[#0a7a57]" : "text-[#d23c50]",
                        )}
                      >
                        {isNum(a.openReturn) ? fmtPct(a.openReturn, 1) : "—"}
                      </span>
                    </Link>
                    <button
                      type="button"
                      onClick={() => {
                        toggleSavedAsset(a.id);
                        showToast("Removed from Watchlist", { detail: `${a.symbol} · ${a.name}` });
                      }}
                      aria-label={`Remove ${a.symbol} from Watchlist`}
                      title="Remove from Watchlist"
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-line text-[#5b48f5] transition hover:border-line2"
                    >
                      <Bookmark className="h-3.5 w-3.5 fill-[#5b48f5]" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Saved / following theses */}
          <section>
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <MonoTag>Saved &amp; following theses</MonoTag>
                <h2 className="mt-1.5 font-display text-[20px] font-semibold tracking-[-0.015em] text-fg">
                  Ideas you&apos;re keeping an eye on
                </h2>
              </div>
              <Link
                href="/theses?view=my&tab=all"
                className="inline-flex items-center gap-1 pb-1 text-[12.5px] font-medium text-dim transition hover:text-fg"
              >
                Open My theses <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            {combinedTheses.length === 0 ? (
              <div className="mt-3 rounded-[22px] border border-dashed border-line2 bg-panel/50 px-4 py-6 text-center">
                <p className="text-[13px] font-medium text-fg">Nothing saved or followed yet</p>
                <p className="mx-auto mt-1 max-w-md text-[12px] leading-relaxed text-mute">
                  Bookmark a thesis in Discover, or hit “Start with this idea” to follow it into My
                  theses.
                </p>
                <Link
                  href="/theses"
                  className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-line px-4 py-2 text-[12.5px] font-medium text-fg transition hover:border-line2"
                >
                  Browse Discover <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            ) : (
              <div className="mt-3 grid gap-2.5 lg:grid-cols-2">
                {combinedTheses.slice(0, 6).map(({ thesis, asset, item }) => (
                  <ThesisCard
                    key={thesis.id}
                    thesis={thesis}
                    asset={asset}
                    item={item}
                    nowIso={nowIso}
                    variant="compact"
                  />
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* ================================== RULES ================================== */}
      {tab === "rules" && (
        <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,0.9fr)]">
          <div className="min-w-0 space-y-4">
            <section className="rounded-[26px] border border-line bg-panel p-4 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <MonoTag>Permission layer</MonoTag>
                  <h2 className="mt-1.5 font-display text-[21px] font-semibold tracking-[-0.015em] text-fg">
                    Your gate guardrails
                  </h2>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#d9d3f5] bg-[#f0edff] px-2.5 py-1 font-mono text-[9.5px] uppercase tracking-[0.08em] text-[#5b48f5]">
                  {rulesLabel(rules.presetId)}
                </span>
              </div>

              <div className="mt-4 rounded-[20px] border border-line bg-[#f8f7ff] p-3.5 sm:p-4">
                <GuardrailControls
                  policy={rules.policy}
                  presetId={rules.presetId}
                  onChange={(next, preset) => {
                    saveRules(next, preset);
                    if (preset !== "custom") {
                      showToast(`${rulesLabel(preset)} rules saved`, {
                        detail: "Applied to every gate verdict and matched idea.",
                        tone: "ok",
                      });
                    }
                  }}
                />
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4">
                <span className="font-mono text-[10px] text-mute">
                  Saved on this device · applied everywhere
                </span>
                <button
                  type="button"
                  onClick={() => {
                    resetRules();
                    showToast("Rules reset to Discipline", {
                      detail: "Default guardrails restored on this device.",
                    });
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full border border-line px-3.5 py-2 text-[12px] font-medium text-dim transition hover:border-line2 hover:text-fg"
                >
                  <RotateCcw className="h-3.5 w-3.5" /> Reset to Discipline
                </button>
              </div>
            </section>

            <section className="rounded-[26px] border border-line bg-panel p-4 sm:p-5">
              <MonoTag>How your rules are used</MonoTag>
              <div className="mt-3 grid gap-2.5 sm:grid-cols-3">
                {[
                  {
                    title: "Gate every setup",
                    body: "Approved or Blocked on every setup.",
                    icon: ShieldCheck,
                  },
                  {
                    title: "Rank matched ideas",
                    body: "Re-ranks live theses when rules change.",
                    icon: Sparkles,
                  },
                  {
                    title: "Watch paper positions",
                    body: "Your attrition limit applies to every tracked position.",
                    icon: Target,
                  },
                ].map((c) => {
                  const Icon = c.icon;
                  return (
                    <div key={c.title} className="rounded-[18px] border border-line bg-[#f8f7ff] p-3.5">
                      <span className="flex h-8 w-8 items-center justify-center rounded-full border border-line bg-panel text-[#5b48f5]">
                        <Icon className="h-4 w-4" />
                      </span>
                      <h3 className="mt-3 font-display text-[13.5px] font-semibold text-fg">
                        {c.title}
                      </h3>
                      <p className="mt-1 text-[11.5px] leading-relaxed text-mute">{c.body}</p>
                    </div>
                  );
                })}
              </div>
              <button
                type="button"
                onClick={() => selectTab("watchlist")}
                className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-line px-4 py-2 text-[12.5px] font-medium text-fg transition hover:border-line2"
              >
                See ideas passing {rulesLabel(rules.presetId)} <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </section>
          </div>

          {/* Right column */}
          <div className="min-w-0 space-y-4">
            <section className="rounded-[26px] border border-line bg-panel p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <MonoTag>Your universe</MonoTag>
                  <h2 className="mt-1.5 font-display text-[18px] font-semibold tracking-tight text-fg">
                    Tuned profile
                  </h2>
                </div>
                <span className="rounded-full border border-line bg-[#f8f7ff] px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.08em] text-mute">
                  {profile.mode === "tuned" ? "Tuned" : "Neutral"}
                </span>
              </div>
              <dl className="mt-4 space-y-3.5">
                <div>
                  <dt className="font-mono text-[9px] uppercase tracking-[0.12em] text-mute">Markets</dt>
                  <dd className="mt-1 text-[13px] text-fg">
                    {profile.markets.length > 0
                      ? profile.markets
                          .map((id) => MARKETS.find((m) => m.id === id)?.label ?? id)
                          .join(" · ")
                      : "All markets"}
                  </dd>
                </div>
                <div>
                  <dt className="font-mono text-[9px] uppercase tracking-[0.12em] text-mute">
                    Narratives
                  </dt>
                  <dd className="mt-1 flex flex-wrap gap-1.5">
                    {profile.narratives.length > 0 ? (
                      profile.narratives.map((id) => (
                        <span
                          key={id}
                          className="rounded-full border border-line bg-[#f8f7ff] px-2.5 py-1 text-[11.5px] text-dim"
                        >
                          {TOPICS.find((t) => t.id === id)?.label ?? id}
                        </span>
                      ))
                    ) : (
                      <span className="text-[13px] text-mute">No narratives picked yet</span>
                    )}
                  </dd>
                </div>
                <div>
                  <dt className="font-mono text-[9px] uppercase tracking-[0.12em] text-mute">
                    First belief
                  </dt>
                  <dd className="mt-1 text-[13px] leading-relaxed text-fg">
                    {profile.belief ? (
                      <>“{profile.belief}”</>
                    ) : (
                      <span className="text-mute">No sentence written yet.</span>
                    )}
                  </dd>
                </div>
              </dl>
              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => reopenOnboarding()}
                  className="inline-flex items-center gap-1.5 rounded-full border border-line bg-[#f8f7ff] px-4 py-2 text-[12.5px] font-medium text-fg transition hover:border-line2"
                >
                  <Settings2 className="h-3.5 w-3.5" /> Retune set-up
                </button>
                <Link
                  href="/theses?view=my&tab=all"
                  className="inline-flex items-center gap-1.5 rounded-full border border-line px-4 py-2 text-[12.5px] font-medium text-dim transition hover:border-line2 hover:text-fg"
                >
                  My theses <ChevronRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </section>

            <section className="rounded-[26px] border border-line bg-panel p-4 sm:p-5">
              <MonoTag>X account</MonoTag>
              {profile.handle ? (
                <>
                  <div className="mt-3 flex items-center gap-3">
                    <Avatar src={profile.avatarUrl} name={profile.name || profile.handle} size={46} />
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-display text-[16px] font-semibold tracking-tight text-fg">
                        {profile.name}
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[12px] text-mute">
                        <span className="inline-flex items-center gap-1">
                          <XGlyph className="h-3 w-3" /> @{profile.handle}
                        </span>
                        {typeof profile.followers === "number" && (
                          <>
                            <span className="text-mute/40">·</span>
                            <span>{fmtCompact(profile.followers)} followers</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                  <p className="mt-3 text-[12px] leading-relaxed text-mute">
                    {followedTheses.length > 0
                      ? `Following ${followedTheses.length} live ${followedTheses.length === 1 ? "thesis" : "theses"} from your feed.`
                      : "Connected via Centaur's tracked X directory. No login, no posting, no DMs."}
                  </p>
                  <button
                    type="button"
                    onClick={() => openXConnect("profile")}
                    className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-line px-4 py-2 text-[12.5px] font-medium text-fg transition hover:border-line2"
                  >
                    Switch account
                  </button>
                </>
              ) : (
                <>
                  <h2 className="mt-2 font-display text-[18px] font-semibold tracking-tight text-fg">
                    Connect your X
                  </h2>
                  <p className="mt-1.5 text-[12.5px] leading-relaxed text-dim">
                    Connect your tracked X account to see its recent calls and 30D record.
                  </p>
                  <button
                    type="button"
                    onClick={() => openXConnect("profile")}
                    className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#5b48f5] px-4 py-2.5 text-[12.5px] font-semibold text-white transition hover:bg-[#4a38e0]"
                  >
                    <XGlyph className="h-3.5 w-3.5" /> Connect X
                  </button>
                </>
              )}
            </section>

            <div className="rounded-[20px] border border-line bg-panel/60 px-4 py-3 text-[11.5px] leading-relaxed text-mute">
              Paper portfolio only. Rules, profile and watchlist stay in this browser.
            </div>
          </div>
        </div>
      )}

      {/* ================================ PROOF LEDGER ================================ */}
      {tab === "ledger" && (
        <div className="mt-4 space-y-4">
          <div className="flex flex-wrap items-start gap-3 rounded-[22px] border border-line bg-panel px-4 py-3.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-line bg-[#f8f7ff] text-[#5b48f5]">
              <ShieldCheck className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-[13px] font-semibold text-fg">
                Decision log
              </div>
              <p className="mt-0.5 text-[12px] leading-relaxed text-mute">
                Records, rule breakdowns, ended theses and webhook deliveries.
              </p>
            </div>
          </div>
          <LedgerClient data={ledgerData} embedded />
        </div>
      )}
    </main>
  );
}
