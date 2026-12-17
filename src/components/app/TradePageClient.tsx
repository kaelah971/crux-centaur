"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  ArrowUpRight,
  Bookmark,
  Bot,
  CheckCircle2,
  Crosshair,
  RefreshCw,
  Settings2,
  ShieldCheck,
  Target,
  Terminal,
  XCircle,
} from "lucide-react";
import { InspectorSheet } from "@/components/InspectorSheet";
import { TradeCard, TradeReadStrip } from "./TradeCard";
import { ShareThesisButton } from "./ShareThesis";
import { MonoTag, SideChip } from "./primitives";
import { toggleFollowedThesis, toggleSavedThesis, useAppState } from "@/lib/app-store";
import { fmtPct, fmtPercentPlain, isNum } from "@/lib/format";
import { evaluatePolicyGate } from "@/lib/policy-engine";
import { rulesLabel, useRules } from "@/lib/rules-store";
import { showToast } from "@/lib/toast-store";
import { computeTradeRead } from "@/lib/trade-read";
import type { AssetPositionSummary, InspectBundle, ThesisSummary } from "@/lib/types";

type SheetTab = "overview" | "thesis" | "gate";

export function TradePageClient({
  initialBundle,
  positions,
  positionsNote,
}: {
  initialBundle: InspectBundle;
  positions: AssetPositionSummary | null;
  positionsNote: string | null;
}) {
  const router = useRouter();
  const app = useAppState();
  const rules = useRules();
  const [bundle, setBundle] = useState<InspectBundle>(initialBundle);
  const asset = bundle.asset;
  const thesis = bundle.selectedThesis?.summary ?? null;
  const regime = bundle.regime ?? null;
  const signals = useMemo(() => bundle.signals ?? {}, [bundle.signals]);
  const backers = bundle.backers ?? [];
  const lead = backers[0] ?? null;

  const gate = useMemo(
    () => (bundle.evidence ? evaluatePolicyGate({ evidence: bundle.evidence, policy: rules.policy }) : null),
    [bundle, rules.policy],
  );
  const read = useMemo(
    () =>
      computeTradeRead({
        signals,
        side: thesis?.side ?? "long",
        chaseLimitPct: rules.policy.maxEntryDriftPct,
      }),
    [signals, thesis?.side, rules.policy.maxEntryDriftPct],
  );

  const [sheetOpen, setSheetOpen] = useState(false);
  const [sheetTab, setSheetTab] = useState<SheetTab>("gate");
  const [sheetBundle, setSheetBundle] = useState<InspectBundle | null>(null);
  const [sheetLoading, setSheetLoading] = useState(false);
  const [sheetError, setSheetError] = useState<string | null>(null);

  async function fetchBundle(thesisId?: number | null): Promise<InspectBundle | null> {
    const qs = new URLSearchParams({ assetId: String(asset.id) });
    const tid = thesisId ?? thesis?.id ?? null;
    if (tid) qs.set("thesisId", String(tid));
    const res = await fetch(`/api/inspect?${qs.toString()}`, { cache: "no-store" });
    const json = await res.json().catch(() => null);
    if (!res.ok) throw new Error(json?.error?.message ?? `Request failed (HTTP ${res.status}).`);
    return json as InspectBundle;
  }

  async function openSheet(thesisId?: number | null, tab: SheetTab = "gate") {
    setSheetTab(tab);
    setSheetOpen(true);
    setSheetBundle(null);
    setSheetError(null);
    setSheetLoading(true);
    try {
      const next = await fetchBundle(thesisId);
      setSheetBundle(next);
    } catch (err) {
      setSheetError(err instanceof Error ? err.message : "Could not load the gate.");
    } finally {
      setSheetLoading(false);
    }
  }

  async function reloadAfterAction() {
    try {
      const next = await fetchBundle(sheetBundle?.selectedThesis?.summary.id ?? thesis?.id ?? null);
      if (next) setBundle(next);
    } catch {
      // keep the current bundle
    }
    router.refresh();
  }

  const isSaved = thesis ? app.savedThesisIds.includes(thesis.id) : false;
  const isFollowed = thesis ? app.followedThesisIds.includes(thesis.id) : false;
  const others: ThesisSummary[] = (bundle.theses ?? []).filter((t) => t.id !== thesis?.id).slice(0, 5);
  const approved = gate?.verdict === "APPROVED";

  return (
    <main className="mx-auto max-w-[1180px] px-4 pb-12 pt-4 sm:px-6 lg:px-8 lg:pt-7">
      {/* Top row */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <MonoTag>Trade card · Rule-checked</MonoTag>
          <h1 className="mt-1.5 hidden font-display text-[26px] font-semibold leading-[1.08] tracking-[-0.025em] text-fg sm:text-[30px] lg:block">
            {asset.symbol} · {thesis ? (thesis.side === "short" ? "Short" : "Long") : "Trade"} card
          </h1>
        </div>
        <div className="hidden items-center gap-2 lg:flex">
          <ShareThesisButton
            assetId={asset.id}
            thesisId={thesis?.id ?? 0}
            symbol={asset.symbol}
            side={thesis?.side ?? "long"}
            title={thesis?.title ?? ""}
            wrongIf={thesis?.wrongIf ?? null}
            label="Share"
            className="py-2"
          />
          <button
            type="button"
            onClick={() => void reloadAfterAction()}
            className="inline-flex items-center gap-1.5 rounded-full border border-line bg-panel px-4 py-2 text-[12.5px] font-medium text-fg transition hover:border-line2"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Refresh live data
          </button>
          <Link
            href={`/terminal?asset=${asset.id}${thesis ? `&thesis=${thesis.id}` : ""}&tab=overview`}
            className="inline-flex items-center gap-1.5 rounded-full border border-line bg-panel px-4 py-2 text-[12.5px] font-medium text-fg transition hover:border-line2"
          >
            Full chart <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {!thesis ? (
        <section className="mt-5 rounded-[28px] border border-line bg-panel p-6 text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#5b48f5]/10 text-[#5b48f5]">
            <Crosshair className="h-5 w-5" />
          </span>
          <h2 className="mt-3 font-display text-[20px] font-semibold tracking-tight text-fg">
            No live structured thesis on {asset.symbol} right now
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-[13px] leading-relaxed text-mute">
            CRUX only builds a Trade Card when Centaur returns a live thesis with a claim and a
            written invalidation rule. Without one there is nothing to review or track.
          </p>
          <Link
            href="/theses"
            className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#5b48f5] px-5 py-2.5 text-[13px] font-semibold text-white"
          >
            Browse live theses <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </section>
      ) : (
        <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
          {/* Main column */}
          <div className="min-w-0 space-y-4">
            <TradeCard
              asset={asset}
              thesis={thesis}
              regime={regime}
              signals={signals}
              leadBackerName={lead?.traderName ?? null}
              leadWinRatePct={lead?.winRate30d ?? null}
              leadSample={lead?.scored30d ?? null}
              backerCount={bundle.selectedThesis?.detail?.backers?.total ?? thesis.backerCount}
              holdingCount={bundle.holdingCount}
              positions={positions}
              gate={gate}
              presetLabel={rulesLabel(rules.presetId)}
              eyebrow="Trade card"
              footer={
                <>
                  <button
                    type="button"
                    onClick={() => void openSheet(thesis.id, "gate")}
                    className="inline-flex items-center gap-2 rounded-full bg-[#5b48f5] px-5 py-2.5 text-[13px] font-semibold text-white shadow-hero transition hover:bg-[#4a38e0] active:scale-[0.98]"
                  >
                    <ShieldCheck className="h-4 w-4" /> Check it against my rules
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const nowSaved = toggleSavedThesis(thesis.id);
                      showToast(nowSaved ? "Saved to My theses" : "Removed from saved", {
                        detail: `${thesis.side.toUpperCase()} ${asset.symbol} · ${thesis.title}`,
                        tone: nowSaved ? "ok" : undefined,
                      });
                    }}
                    className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-4 py-2.5 text-[12.5px] font-medium text-fg transition hover:border-line2"
                  >
                    <Bookmark className={`h-3.5 w-3.5 ${isSaved ? "fill-[#5b48f5] text-[#5b48f5]" : "text-mute"}`} />
                    {isSaved ? "Saved" : "Save"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const nowFollowing = toggleFollowedThesis(thesis.id);
                      showToast(nowFollowing ? "Following this thesis" : "Stopped following", {
                        detail: nowFollowing ? "It stays in My theses and Watchlist." : undefined,
                      });
                    }}
                    className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-4 py-2.5 text-[12.5px] font-medium text-fg transition hover:border-line2"
                  >
                    {isFollowed ? "Following" : "Follow"}
                  </button>
                  <ShareThesisButton
                    assetId={asset.id}
                    thesisId={thesis.id}
                    symbol={asset.symbol}
                    side={thesis.side}
                    title={thesis.title}
                    wrongIf={thesis.wrongIf ?? null}
                  />
                </>
              }
            />

            <TradeReadStrip read={read} />

            {/* Rule breakdown */}
            {gate && gate.evaluations.length > 0 && (
              <section className="rounded-[26px] border border-line bg-panel p-4 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <MonoTag>Permission · under your saved rules</MonoTag>
                    <h2 className="mt-1.5 font-display text-[20px] font-semibold tracking-tight text-fg">
                      {approved
                        ? `Approved under ${rulesLabel(rules.presetId)} — ${gate.passedCount}/${gate.totalRules} checks passed`
                        : `Blocked under ${rulesLabel(rules.presetId)} — ${gate.blockers.length} blocker${
                            gate.blockers.length === 1 ? "" : "s"
                          }`}
                    </h2>
                  </div>
                  <Link
                    href="/portfolio?tab=rules"
                    className="inline-flex items-center gap-1.5 rounded-full border border-line px-3.5 py-2 text-[12px] font-medium text-fg transition hover:border-line2"
                  >
                    <Settings2 className="h-3.5 w-3.5" /> Tune rules
                  </Link>
                </div>
                <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                  {gate.evaluations.map((r) => (
                    <li
                      key={r.ruleId}
                      className={`flex items-start gap-2.5 rounded-[16px] border px-3.5 py-3 ${
                        r.passed ? "border-line bg-white" : "border-[#f1c9cd] bg-[#fff5f5]"
                      }`}
                    >
                      {r.passed ? (
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#0a8f68]" />
                      ) : (
                        <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#d23c50]" />
                      )}
                      <span className="min-w-0">
                        <span className="block text-[12.5px] font-semibold text-fg">{r.label}</span>
                        <span className="mt-0.5 block text-[11.5px] leading-snug text-mute">
                          {r.actualDisplay} · needs {r.thresholdDisplay}
                        </span>
                      </span>
                    </li>
                  ))}
                </ul>
                <p className="mt-3 text-[11.5px] leading-relaxed text-mute">
                  Rules are saved on this device and apply to every verdict. Switching to Explorer or
                  Contrarian re-evaluates the same live Centaur data instantly.
                </p>
              </section>
            )}

            {/* What happens next */}
            <section className="rounded-[26px] border border-line bg-panel p-4 sm:p-5">
              <MonoTag>What happens next</MonoTag>
              <div className="mt-3 grid gap-2.5 sm:grid-cols-3">
                {[
                  {
                    icon: ShieldCheck,
                    title: "1 · Check your rules",
                    body: "Your saved rules approve or block the idea with real numbers, not opinions.",
                  },
                  {
                    icon: CheckCircle2,
                    title: "2 · Track a paper position",
                    body: "Paper only. CRUX records the invalidation rule and snapshots backers and holdings at entry.",
                  },
                  {
                    icon: Target,
                    title: "3 · Follow the evidence",
                    body: "Sync live or signed webhooks flag when the thesis ends or holders leave. Every step is recorded in the decision log.",
                  },
                ].map((s) => {
                  const Icon = s.icon;
                  return (
                    <div key={s.title} className="rounded-[18px] border border-line bg-[#f8f7ff] p-3.5">
                      <span className="flex h-8 w-8 items-center justify-center rounded-full border border-line bg-white text-[#5b48f5]">
                        <Icon className="h-4 w-4" />
                      </span>
                      <h3 className="mt-2.5 font-display text-[14px] font-semibold tracking-tight text-fg">
                        {s.title}
                      </h3>
                      <p className="mt-1 text-[12px] leading-relaxed text-mute">{s.body}</p>
                    </div>
                  );
                })}
              </div>
              <p className="mt-3 text-[11.5px] leading-relaxed text-mute">
                Paper only — CRUX never places orders and takes no custody. Charts use live
                Hyperliquid / Yahoo Finance prices; the thesis, invalidation rule, positioning,
                backers and track records come from Centaur API v2.
              </p>
            </section>
          </div>

          {/* Right rail */}
          <aside className="min-w-0 space-y-4">
            {/* Live positioning book */}
            <section className="rounded-[26px] border border-line bg-panel p-4">
              <div className="flex items-center justify-between">
                <MonoTag>Who&apos;s actually in it</MonoTag>
                <span className="font-mono text-[9px] uppercase tracking-[0.08em] text-mute">
                  Centaur /positions/open
                </span>
              </div>
              {positions && positions.totalOpen > 0 ? (
                <>
                  <div className="mt-3 grid grid-cols-3 gap-2">
                    <div className="rounded-[16px] bg-[#eefbf5] px-3 py-2.5">
                      <div className="font-mono text-[9px] uppercase tracking-[0.08em] text-[#0a7a57]">Long</div>
                      <div className="mt-1 font-display text-[20px] font-bold leading-none text-[#0a8f68]">
                        {positions.openLongCount}
                      </div>
                    </div>
                    <div className="rounded-[16px] bg-[#fff1f2] px-3 py-2.5">
                      <div className="font-mono text-[9px] uppercase tracking-[0.08em] text-[#b8324f]">Short</div>
                      <div className="mt-1 font-display text-[20px] font-bold leading-none text-[#d23c50]">
                        {positions.openShortCount}
                      </div>
                    </div>
                    <div className="rounded-[16px] bg-[#f3f0ff] px-3 py-2.5">
                      <div className="font-mono text-[9px] uppercase tracking-[0.08em] text-[#4f3ef0]">Holders</div>
                      <div className="mt-1 font-display text-[20px] font-bold leading-none text-[#4f3ef0]">
                        {positions.distinctHolders}
                      </div>
                    </div>
                  </div>
                  <p className="mt-2.5 text-[11.5px] leading-relaxed text-mute">
                    Open positions Centaur tracks on {asset.symbol} right now. Avg open return{" "}
                    <b className="font-semibold text-fg">
                      {positions.avgOpenReturnPct != null ? fmtPct(positions.avgOpenReturnPct, 1) : "—"}
                    </b>
                    {positions.truncated ? " · page limited to 200 rows" : ""}.
                  </p>
                </>
              ) : (
                <p className="mt-2 text-[12px] leading-relaxed text-mute">
                  {positionsNote ?? `No open positions returned for ${asset.symbol} right now.`}
                </p>
              )}

              {backers.length > 0 && (
                <div className="mt-4 border-t border-line pt-3">
                  <div className="font-mono text-[9px] uppercase tracking-[0.1em] text-mute">
                    Backers of this thesis ({bundle.selectedThesis?.detail?.backers?.total ?? backers.length})
                  </div>
                  <ul className="mt-2 space-y-2">
                    {backers.slice(0, 6).map((b) => (
                      <li key={b.traderId} className="flex items-center gap-2.5">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#f0edff] font-mono text-[10px] font-bold text-[#4f3ef0]">
                          {b.traderName.trim().slice(0, 2).toUpperCase()}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate text-[12.5px] font-semibold text-fg">{b.traderName}</span>
                            {b.holding ? (
                              <span className="shrink-0 rounded-full bg-[#0fa875]/10 px-1.5 py-0.5 font-mono text-[8.5px] font-bold uppercase leading-none tracking-[0.06em] text-[#0a7a57]">
                                Holding
                              </span>
                            ) : (
                              <span className="shrink-0 rounded-full bg-[#17142b]/[0.05] px-1.5 py-0.5 font-mono text-[8.5px] font-bold uppercase leading-none tracking-[0.06em] text-mute">
                                Backed only
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 font-mono text-[9.5px] text-mute">
                            {b.handle ? `@${b.handle}` : `Trader #${b.traderId}`}
                            {isNum(b.winRate30d) && isNum(b.scored30d)
                              ? ` · ${fmtPercentPlain(b.winRate30d, 1)} 30D win · ${b.scored30d} scored`
                              : " · no 30D record"}
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>
                  <p className="mt-2.5 text-[11px] leading-relaxed text-mute">
                    &ldquo;Backed only&rdquo; means the trader voiced the thesis without an open position
                    Centaur can see.
                  </p>
                </div>
              )}
            </section>

            {/* Other theses */}
            {others.length > 0 && (
              <section className="rounded-[26px] border border-line bg-panel p-4">
                <MonoTag>Other live theses on {asset.symbol}</MonoTag>
                <ul className="mt-2.5 divide-y divide-line">
                  {others.map((t) => (
                    <li key={t.id}>
                      <Link
                        href={`/trade?asset=${asset.id}&thesis=${t.id}`}
                        className="flex items-start gap-2.5 py-2.5 transition hover:opacity-80"
                      >
                        <SideChip side={t.side} className="mt-0.5 shrink-0" />
                        <span className="min-w-0 flex-1">
                          <span className="line-clamp-2 text-[12.5px] font-medium leading-snug text-fg">
                            {t.title}
                          </span>
                          <span className="mt-0.5 block font-mono text-[9.5px] text-mute">
                            {t.backerCount} backers · {t.status} · #{t.id}
                          </span>
                        </span>
                        <ArrowRight className="mt-1 h-3.5 w-3.5 shrink-0 text-mute" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {/* Agents & API */}
            <section className="rounded-[26px] border border-dashed border-[#cfc8f2] bg-[#faf9ff] p-4">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#5b48f5]/10 text-[#5b48f5]">
                  <Bot className="h-4 w-4" />
                </span>
                <div>
                  <div className="font-display text-[14px] font-semibold tracking-tight text-fg">
                    CRUX Guard for agents
                  </div>
                  <div className="font-mono text-[9px] uppercase tracking-[0.1em] text-mute">
                    REST + MCP · belief in, checked trade out
                  </div>
                </div>
              </div>
              <p className="mt-2.5 text-[11.5px] leading-relaxed text-mute">
                Any agent can send a belief or a trade and get the same verdict, blockers and
                invalidation rule shown here.
              </p>
              <pre className="mt-2.5 overflow-x-auto rounded-[14px] bg-[#17142b] px-3 py-2.5 font-mono text-[10px] leading-relaxed text-[#d9d3ff]">
{`POST /api/guard
{"symbol":"${asset.symbol}","side":"${(thesis.side === "short" ? "short" : "long")}","preset":"${rules.presetId === "custom" ? "discipline" : rules.presetId}"}`}
              </pre>
              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[9.5px] text-mute">
                <span>MCP: POST /api/mcp</span>
                <span className="inline-flex items-center gap-1 text-[#4f3ef0]">
                  <Terminal className="h-3 w-3" /> crux_recommend_trade
                </span>
                <span className="inline-flex items-center gap-1 text-[#4f3ef0]">
                  <Terminal className="h-3 w-3" /> crux_check_trade
                </span>
              </div>
            </section>
          </aside>
        </div>
      )}

      {sheetOpen && (
        <InspectorSheet
          initialTab={sheetTab}
          bundle={sheetBundle}
          loading={sheetLoading}
          error={sheetError}
          onClose={() => {
            setSheetOpen(false);
            void reloadAfterAction();
          }}
          onSelectThesis={(id) => void openSheet(id, sheetTab)}
          onRetry={() => void openSheet(sheetBundle?.selectedThesis?.summary.id ?? thesis?.id ?? null, sheetTab)}
          onActionComplete={() => void reloadAfterAction()}
        />
      )}
    </main>
  );
}
