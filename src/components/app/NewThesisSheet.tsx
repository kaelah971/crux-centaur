"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookmarkPlus,
  Check,
  LoaderCircle,
  Sparkles,
  Target,
} from "lucide-react";
import { addCreatedThesis, useAppState } from "@/lib/app-store";
import { showToast } from "@/lib/toast-store";
import { closeNewThesis, useNewThesis } from "@/lib/ui-store";
import type {
  BeliefMatchItem,
  BeliefResponse,
  InspectBundle,
  ThesisSummary,
} from "@/lib/types";
import { SideChip, TickerAvatar, Sheet, InlineError } from "./primitives";
import { TradeCard } from "./TradeCard";
import { ShareThesisButton } from "./ShareThesis";

const STARTERS = [
  "Rate cuts are coming sooner than the market thinks",
  "AI capex keeps running hot into 2027",
  "Bitcoin's leverage washout is over",
  "Memory demand outruns supply for years",
];

const STRENGTH_LABEL: Record<BeliefMatchItem["strength"], string> = {
  strong: "Strong match",
  related: "Related",
  weak: "Loose tie",
  loose: "Loose tie",
} as Record<BeliefMatchItem["strength"], string>;

function thesisFromMatch(m: BeliefMatchItem): ThesisSummary {
  return {
    id: m.thesisId,
    assetId: m.assetId,
    kind: "standard",
    side: m.side,
    title: m.title,
    statement: m.statement,
    category: m.category,
    horizon: m.horizon,
    mustBeTrue: m.mustBeTrue,
    wrongIf: m.wrongIf,
    status: m.status,
    importance: m.importance,
    backerCount: m.backerCount,
  };
}

function NewThesisInner() {
  const app = useAppState();
  const initial = useNewThesis();
  const [text, setText] = useState(initial.initialText);
  const [phase, setPhase] = useState<"idle" | "loading" | "done" | "error">("idle");
  const [result, setResult] = useState<BeliefResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [topBundle, setTopBundle] = useState<InspectBundle | null>(null);
  const [topLoading, setTopLoading] = useState(false);
  const areaRef = useRef<HTMLTextAreaElement>(null);
  const autoRan = useRef(false);
  const runRef = useRef(0);

  useEffect(() => {
    if (!initial.open || autoRan.current) return;
    autoRan.current = true;
    if (initial.initialText.trim().length >= 3) {
      void submit();
    } else {
      setTimeout(() => areaRef.current?.focus(), 80);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initial.open, initial.nonce]);

  async function submit(e?: FormEvent) {
    e?.preventDefault();
    const premise = text.trim();
    if (premise.length < 3) {
      setError("Write one sentence about what you believe.");
      setPhase("error");
      return;
    }
    setError(null);
    setSaved(false);
    setPhase("loading");
    setResult(null);
    setTopBundle(null);
    const runId = ++runRef.current;
    try {
      const res = await fetch("/api/belief", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          belief: premise,
          markets: app.profile.markets,
          narratives: app.profile.narratives,
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        setError(json?.error?.message ?? "Could not map that belief to live theses. Try again.");
        setPhase("error");
        return;
      }
      const belief = json as BeliefResponse;
      setResult(belief);
      setPhase("done");

      // Hydrate the top match into a full Trade Card (signals, entry reference, backers, holdings).
      const top = belief.matches?.[0];
      if (top) {
        setTopLoading(true);
        try {
          const r = await fetch(
            `/api/inspect?assetId=${top.assetId}&thesisId=${top.thesisId}`,
            { cache: "no-store" },
          );
          if (r.ok) {
            const bundle = (await r.json()) as InspectBundle;
            if (runRef.current === runId) setTopBundle(bundle);
          }
        } catch {
          // Trade Card falls back to the belief match fields.
        } finally {
          if (runRef.current === runId) setTopLoading(false);
        }
      }
    } catch {
      setError("Network error while mapping your belief. Check your connection and try again.");
      setPhase("error");
    }
  }

  function save() {
    const premise = text.trim();
    const top = result?.matches[0] ?? null;
    addCreatedThesis({
      text: premise,
      source: "composer",
      matchedThesisId: top?.thesisId ?? null,
      matchedAssetId: top?.assetId ?? null,
      matchedSymbol: top?.symbol ?? null,
      matchedTitle: top?.title ?? null,
      matchedCount: result?.matchedCount ?? 0,
    });
    setSaved(true);
    showToast(top ? `Saved to My theses · following ${top.symbol}` : "Saved as a premise", {
      detail: top
        ? "We added the closest live thesis to Following."
        : "No live thesis matches yet — it stays in Created until one does.",
      tone: "ok",
    });
    closeNewThesis();
  }

  const top = result?.matches[0] ?? null;
  const secondary = result?.matches.slice(1, 2) ?? [];
  const topThesis = top ? (topBundle?.selectedThesis?.summary ?? thesisFromMatch(top)) : null;
  const lead = topBundle?.backers?.[0] ?? null;

  return (
    <div className="space-y-4">
      <form onSubmit={submit}>
        <div className="rounded-[22px] border border-line bg-[#f4f2fc] p-3 transition focus-within:border-[#4a38e0]/45">
          <textarea
            ref={areaRef}
            value={text}
            onChange={(e) => setText(e.target.value.slice(0, 280))}
            rows={3}
            placeholder="Rate cuts are coming sooner than the market thinks…"
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void submit();
              }
            }}
            className="w-full resize-none bg-transparent px-2 pt-1 text-[15px] leading-relaxed text-fg outline-none placeholder:text-mute"
            aria-label="What do you believe?"
          />
          <div className="flex items-center justify-between gap-2 px-1 pb-0.5">
            <span className="font-mono text-[10px] text-mute">{text.length}/280</span>
            <button
              type="submit"
              disabled={phase === "loading"}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#5b48f5] px-4 py-2 text-[12.5px] font-semibold text-white transition hover:bg-[#4a38e0] active:scale-[0.98] disabled:opacity-60"
            >
              {phase === "loading" ? (
                <>
                  <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> Mapping…
                </>
              ) : (
                <>
                  Show the trade <ArrowRight className="h-3.5 w-3.5" />
                </>
              )}
            </button>
          </div>
        </div>
      </form>

      {phase === "idle" && (
        <div className="flex flex-wrap gap-1.5">
          {STARTERS.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => {
                setText(s);
                setError(null);
                areaRef.current?.focus();
              }}
              className="rounded-full border border-line bg-panel px-3 py-1.5 text-[11.5px] text-dim transition hover:border-line2 hover:text-fg"
            >
              {s}
            </button>
          ))}
        </div>
      )}

      {phase === "error" && error && <InlineError message={error} />}

      {phase === "loading" && (
        <div className="space-y-2.5 rounded-[22px] border border-line bg-panel p-4">
          <div className="flex items-center gap-2 text-[12.5px] text-mute">
            <LoaderCircle className="h-4 w-4 animate-spin text-[#5b48f5]" />
            Ranking live Centaur theses against your sentence…
          </div>
          <div className="h-16 animate-pulse rounded-[16px] bg-panel2" />
          <div className="h-16 animate-pulse rounded-[16px] bg-panel2" />
        </div>
      )}

      {phase === "done" && result && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[12.5px] text-dim">
              <Sparkles className="h-4 w-4 text-[#5b48f5]" />
              {result.matchedCount > 0
                ? `${result.matchedCount} live ${result.matchedCount === 1 ? "thesis" : "theses"} line up with your belief`
                : "No live thesis matches that sentence yet"}
            </div>
            <span className="font-mono text-[10px] text-mute">
              {result.evaluated} live theses checked
            </span>
          </div>

          {!top || !topThesis ? (
            <div className="rounded-[22px] border border-dashed border-line2 bg-panel px-5 py-6 text-center">
              <p className="font-display text-[16px] font-semibold text-fg">
                This one is ahead of the live tape.
              </p>
              <p className="mx-auto mt-1.5 max-w-sm text-[12.5px] leading-relaxed text-mute">
                Centaur has no active structured thesis on that yet. Save it as a premise and it
                stays in My theses — CRUX only pairs it with real live theses when they exist.
              </p>
            </div>
          ) : (
            <>
              {/* The top match is a full Trade Card: the trade, am I late, who's in it, what proves it wrong */}
              <TradeCard
                asset={
                  topBundle?.asset ?? {
                    id: top.assetId,
                    name: top.name,
                    symbol: top.symbol,
                    slug: null,
                  }
                }
                thesis={topThesis}
                regime={topBundle?.regime ?? null}
                signals={topBundle?.signals ?? null}
                leadBackerName={lead?.traderName ?? null}
                leadWinRatePct={lead?.winRate30d ?? null}
                leadSample={lead?.scored30d ?? null}
                backerCount={topBundle?.selectedThesis?.detail?.backers?.total ?? top.backerCount}
                holdingCount={topBundle?.holdingCount ?? null}
                eyebrow="Your belief maps to this trade"
                strengthLabel={topLoading ? "Loading live read…" : null}
                matchChip={
                  <span className="rounded-full border border-[#d9d3f5] bg-white px-2.5 py-1 font-mono text-[9px] font-semibold uppercase tracking-[0.08em] leading-none text-[#5b48f5]">
                    {STRENGTH_LABEL[top.strength] ?? "Match"}
                  </span>
                }
                ctaHref={`/trade?asset=${top.assetId}&thesis=${top.thesisId}`}
                ctaLabel="Open the full trade card"
                ctaOnClick={closeNewThesis}
              />
              <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
                <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                  {top.matchedTerms.length > 0 && (
                    <>
                      <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-mute">
                        Matched on
                      </span>
                      {top.matchedTerms.slice(0, 6).map((term) => (
                        <span
                          key={term}
                          className="rounded-full border border-line bg-panel px-2 py-0.5 font-mono text-[9.5px] text-dim"
                        >
                          {term}
                        </span>
                      ))}
                    </>
                  )}
                </div>
                <ShareThesisButton
                  assetId={top.assetId}
                  thesisId={top.thesisId}
                  symbol={top.symbol}
                  side={top.side}
                  title={top.title}
                  wrongIf={top.wrongIf}
                  belief={text.trim()}
                  label="Share this take as a card"
                  className="shrink-0 py-2 text-[12px]"
                />
              </div>

              {secondary.length > 0 && (
                <div className="space-y-2">
                  <div className="px-1 font-mono text-[9px] uppercase tracking-[0.1em] text-mute">
                    Also lining up
                  </div>
                  {secondary.map((m) => (
                    <Link
                      key={m.thesisId}
                      href={`/trade?asset=${m.assetId}&thesis=${m.thesisId}`}
                      onClick={closeNewThesis}
                      className="flex items-center gap-2.5 rounded-[18px] border border-line bg-panel px-3.5 py-3 transition hover:border-line2"
                    >
                      <TickerAvatar symbol={m.symbol} size="sm" />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="font-display text-[13px] font-semibold text-fg">
                            {m.symbol}
                          </span>
                          <SideChip side={m.side} />
                          <span className="truncate text-[11px] text-mute">{m.name}</span>
                        </div>
                        <div className="mt-0.5 line-clamp-1 text-[12px] font-medium text-fg">
                          {m.title}
                        </div>
                        {m.wrongIf && (
                          <div className="mt-0.5 flex items-center gap-1 line-clamp-1 text-[11px] text-[#a8283c]">
                            <Target className="h-3 w-3 shrink-0" />
                            <span className="truncate">{m.wrongIf}</span>
                          </div>
                        )}
                      </div>
                      <ArrowRight className="h-3.5 w-3.5 shrink-0 text-mute" />
                    </Link>
                  ))}
                </div>
              )}
            </>
          )}

          <div className="flex flex-col gap-2 pt-1 sm:flex-row">
            <button
              type="button"
              onClick={save}
              disabled={saved}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-full border border-line bg-white px-5 py-3 text-[13px] font-semibold text-fg transition hover:border-line2 active:scale-[0.99]"
            >
              {saved ? <Check className="h-4 w-4" /> : <BookmarkPlus className="h-4 w-4" />}
              {top ? "Add to My theses & follow" : "Save as a premise"}
            </button>
            <button
              type="button"
              onClick={() => {
                setPhase("idle");
                setResult(null);
                setTopBundle(null);
                setTimeout(() => areaRef.current?.focus(), 30);
              }}
              className="rounded-full border border-line px-5 py-3 text-[13px] font-medium text-dim transition hover:border-line2 hover:text-fg"
            >
              Rewrite
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function NewThesisSheet() {
  const { open, nonce } = useNewThesis();
  return (
    <Sheet
      open={open}
      onClose={closeNewThesis}
      title="What do you believe?"
      subtitle="One sentence. CRUX maps it to a live trade card and its invalidation rule."
      width="max-w-[640px]"
    >
      {open && <NewThesisInner key={nonce} />}
    </Sheet>
  );
}
