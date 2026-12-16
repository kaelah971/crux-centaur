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
import type { BeliefMatchItem, BeliefResponse } from "@/lib/types";
import { SideChip, TickerAvatar, Sheet, InlineError } from "./primitives";

const STARTERS = [
  "Rate cuts are coming sooner than the market thinks",
  "AI capex keeps running hot into 2027",
  "Bitcoin's leverage washout is over",
  "Memory demand outruns supply for years",
];

const STRENGTH_LABEL: Record<BeliefMatchItem["strength"], string> = {
  strong: "Strong match",
  related: "Related",
  loose: "Loose tie",
};

function NewThesisInner() {
  const app = useAppState();
  const initial = useNewThesis();
  const [text, setText] = useState(initial.initialText);
  const [phase, setPhase] = useState<"idle" | "loading" | "done" | "error">("idle");
  const [result, setResult] = useState<BeliefResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const areaRef = useRef<HTMLTextAreaElement>(null);
  const autoRan = useRef(false);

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
    setPhase("loading");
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
      setResult(json as BeliefResponse);
      setPhase("done");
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

  return (
    <div className="space-y-4">
      <form onSubmit={submit}>
        <div className="rounded-[22px] border border-line bg-[#0e0e10] p-3 transition focus-within:border-[#f2c97d]/45">
          <textarea
            ref={areaRef}
            value={text}
            onChange={(e) => setText(e.target.value.slice(0, 280))}
            rows={3}
            placeholder="Rate cuts are coming sooner than the market thinks…"
            className="w-full resize-none bg-transparent px-2 pt-1 text-[15px] leading-relaxed text-fg outline-none placeholder:text-mute"
            aria-label="What do you believe?"
          />
          <div className="flex items-center justify-between gap-2 px-1 pb-0.5">
            <span className="font-mono text-[10px] text-mute">{text.length}/280</span>
            <button
              type="submit"
              disabled={phase === "loading"}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#f2ede3] px-4 py-2 text-[12.5px] font-semibold text-[#111112] transition hover:bg-white active:scale-[0.98] disabled:opacity-60"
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
            <LoaderCircle className="h-4 w-4 animate-spin text-[#f2c97d]" />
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
              <Sparkles className="h-4 w-4 text-[#f2c97d]" />
              {result.matchedCount > 0
                ? `${result.matchedCount} live ${result.matchedCount === 1 ? "thesis" : "theses"} line up with your belief`
                : "No live thesis matches that sentence yet"}
            </div>
            <span className="font-mono text-[10px] text-mute">
              {result.evaluated} live theses checked
            </span>
          </div>

          {result.matches.length === 0 ? (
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
            <div className="space-y-2.5">
              {result.matches.slice(0, 2).map((m, idx) => (
                <div
                  key={m.thesisId}
                  className={
                    idx === 0
                      ? "rounded-[22px] border border-[#453a28] bg-[#17140f] p-4"
                      : "rounded-[22px] border border-line bg-panel p-4"
                  }
                >
                  <div className="flex items-center gap-2.5">
                    <TickerAvatar symbol={m.symbol} size="sm" />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-display text-[14px] font-semibold text-fg">
                          {m.symbol}
                        </span>
                        <span className="truncate font-mono text-[10.5px] text-mute">{m.name}</span>
                        <SideChip side={m.side} />
                      </div>
                      {m.signalLine && (
                        <div className="mt-0.5 truncate font-mono text-[9.5px] uppercase tracking-[0.06em] text-mute">
                          {m.signalLine}
                        </div>
                      )}
                    </div>
                    <span className="shrink-0 rounded-full border border-line bg-panel2 px-2 py-1 font-mono text-[9px] uppercase tracking-[0.08em] text-[#f2c97d]">
                      {STRENGTH_LABEL[m.strength]}
                    </span>
                  </div>
                  <h3 className="mt-3 font-display text-[16px] font-semibold leading-snug tracking-tight text-fg">
                    {m.title}
                  </h3>
                  <p className="mt-1.5 line-clamp-2 text-[12.5px] leading-relaxed text-dim">
                    {m.statement}
                  </p>
                  {m.wrongIf && (
                    <div className="mt-3 flex items-start gap-2 rounded-[14px] border border-[#3e2626] bg-[#201415] px-3 py-2 text-[11.5px] leading-snug text-[#ffb0aa]">
                      <Target className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      <span>
                        <span className="font-semibold text-[#ff9c96]">Wrong if: </span>
                        {m.wrongIf}
                      </span>
                    </div>
                  )}
                  {idx === 0 && (
                    <Link
                      href={`/terminal?asset=${m.assetId}&thesis=${m.thesisId}`}
                      onClick={closeNewThesis}
                      className="mt-3 inline-flex items-center gap-1 text-[12.5px] font-medium text-[#f2c97d] hover:underline"
                    >
                      Explore this thesis in the terminal <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  )}
                </div>
              ))}
            </div>
          )}

          <div className="flex flex-col gap-2 pt-1 sm:flex-row">
            <button
              type="button"
              onClick={save}
              disabled={saved}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-[#f2ede3] px-5 py-3 text-[13.5px] font-semibold text-[#111112] transition hover:bg-white active:scale-[0.99]"
            >
              {saved ? <Check className="h-4 w-4" /> : <BookmarkPlus className="h-4 w-4" />}
              {result.matches.length > 0 ? "Add to My theses & follow" : "Save as a premise"}
            </button>
            <button
              type="button"
              onClick={() => {
                setPhase("idle");
                setResult(null);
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
      subtitle="One sentence about the world. CRUX turns it into a live thesis you can gate — and shows what would make it wrong."
    >
      {open && <NewThesisInner key={nonce} />}
    </Sheet>
  );
}
