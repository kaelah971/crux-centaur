"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  ChevronLeft,
  Compass,
  LoaderCircle,
  Sparkles,
  Target,
  X,
} from "lucide-react";
import {
  addCreatedThesis,
  completeOnboarding,
  DEFAULT_PROFILE,
  updateAppState,
  useAppState,
  type OnboardingMode,
} from "@/lib/app-store";
import { showToast } from "@/lib/toast-store";
import { MARKETS, TOPICS } from "@/lib/thesis-view";
import type { BeliefResponse } from "@/lib/types";
import { LogoMark, cx } from "@/components/ui";
import {
  MonoTag,
  SideChip,
  TickerAvatar,
  XGlyph,
} from "./primitives";
import { XConnectPanel } from "./XConnect";

type Step = "start" | "markets" | "narratives" | "belief" | "x" | "finish";

const STARTERS_BY_TOPIC: Record<string, string> = {
  ai: "AI compute demand keeps outrunning supply",
  crypto: "Bitcoin's leverage washout is over",
  macro: "Rate cuts are coming sooner than the market thinks",
  valuation: "Cheap earnings growth gets re-rated first",
  flow: "The crowd is on the wrong side of this tape",
  sector: "Power demand from data centres keeps rising",
};

const GENERIC_STARTERS = [
  "Rate cuts are coming sooner than the market thinks",
  "AI capex keeps running hot into 2027",
  "Bitcoin's leverage washout is over",
];

const STRENGTH_LABEL: Record<string, string> = {
  strong: "Strong match",
  related: "Related",
  loose: "Loose tie",
};

const STEP_DOTS: Step[] = ["markets", "narratives", "belief", "x"];

function BrandBar({ canClose, onClose }: { canClose: boolean; onClose: () => void }) {
  return (
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-2.5">
        <span className="flex h-8 w-8 items-center justify-center rounded-[10px] border border-[#4a3c25] bg-[#1b160f] text-[#f2c97d]">
          <LogoMark className="h-[15px] w-[15px]" />
        </span>
        <span className="font-display text-[16px] font-bold tracking-[0.1em] text-fg">CRUX</span>
      </div>
      {canClose ? (
        <button
          type="button"
          onClick={onClose}
          aria-label="Close set-up"
          className="flex h-9 w-9 items-center justify-center rounded-full border border-line bg-panel text-dim transition hover:text-fg"
        >
          <X className="h-4 w-4" />
        </button>
      ) : (
        <MonoTag className="text-mute/70">Centaur API v2</MonoTag>
      )}
    </div>
  );
}

function Dots({ step }: { step: Step }) {
  const index = STEP_DOTS.indexOf(step);
  return (
    <div className="flex items-center justify-center gap-1.5" aria-hidden>
      {STEP_DOTS.map((s, i) => (
        <span
          key={s}
          className={cx(
            "h-1.5 rounded-full transition-all",
            i === index ? "w-5 bg-[#f2ede3]" : i < index ? "w-1.5 bg-[#f2ede3]/60" : "w-1.5 bg-line2",
          )}
        />
      ))}
    </div>
  );
}

export function Onboarding() {
  const router = useRouter();
  const app = useAppState();
  const profile = app.profile;
  const hasHistory = Boolean(profile.createdAt) || app.created.length > 0;
  const initialProfile = profile.createdAt ? profile : DEFAULT_PROFILE;

  const [step, setStep] = useState<Step>("start");
  const [mode, setMode] = useState<OnboardingMode>("tuned");
  const [markets, setMarkets] = useState<string[]>(initialProfile.markets ?? []);
  const [narratives, setNarratives] = useState<string[]>(initialProfile.narratives ?? []);
  const [belief, setBelief] = useState(initialProfile.belief ?? "");
  const [phase, setPhase] = useState<"idle" | "loading" | "done" | "error">("idle");
  const [result, setResult] = useState<BeliefResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyFinish, setBusyFinish] = useState(false);
  const areaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [step]);

  const starters = useMemo(() => {
    const picks = narratives
      .map((id) => STARTERS_BY_TOPIC[id])
      .filter((s): s is string => Boolean(s));
    return Array.from(new Set([...picks, ...GENERIC_STARTERS])).slice(0, 4);
  }, [narratives]);

  function toggle(list: string[], value: string, set: (next: string[]) => void) {
    set(list.includes(value) ? list.filter((v) => v !== value) : [...list, value]);
  }

  const canClose = hasHistory;

  function closeSetup() {
    updateAppState((s) => ({ ...s, profile: { ...s.profile, onboarded: true } }));
  }

  function finalize(overrides: { mode?: OnboardingMode; markets?: string[]; narratives?: string[]; belief?: string } = {}) {
    if (busyFinish) return;
    setBusyFinish(true);
    const finalMode = overrides.mode ?? mode;
    const finalMarkets = overrides.markets ?? markets;
    const finalNarratives = overrides.narratives ?? narratives;
    const finalBelief = (overrides.belief ?? belief).trim();

    // Save the belief as a "Created" premise + follow its closest live thesis once.
    if (finalMode === "tuned" && finalBelief.length >= 3 && result) {
      const already = app.created.some(
        (c) => c.source === "onboarding" && c.text.trim().toLowerCase() === finalBelief.toLowerCase(),
      );
      if (!already) {
        const top = result.matches[0] ?? null;
        addCreatedThesis({
          text: finalBelief,
          source: "onboarding",
          matchedThesisId: top?.thesisId ?? null,
          matchedAssetId: top?.assetId ?? null,
          matchedSymbol: top?.symbol ?? null,
          matchedTitle: top?.title ?? null,
          matchedCount: result.matchedCount,
        });
      }
    }

    completeOnboarding({
      mode: finalMode,
      name: app.profile.name,
      markets: finalMarkets,
      narratives: finalNarratives,
      belief: finalBelief,
      handle: app.profile.handle ?? null,
      traderId: app.profile.traderId ?? null,
      avatarUrl: app.profile.avatarUrl ?? null,
      followers: app.profile.followers ?? null,
      platform: app.profile.platform ?? null,
    });

    const interests = finalMarkets.length + finalNarratives.length;
    showToast(
      finalMode === "tuned"
        ? interests > 0
          ? `Your universe: ${interests} interest${interests === 1 ? "" : "s"} tracked`
          : "You're in — tuned to your belief"
        : "You're in — neutral feed",
      {
        detail:
          finalMode === "tuned"
            ? "Retune anytime in Portfolio → Rules."
            : "CRUX learns as you save, follow and gate ideas.",
        tone: "ok",
      },
    );
    setBusyFinish(false);
    router.replace("/app");
  }

  function chooseNeutral() {
    setMode("neutral");
    finalize({ mode: "neutral" });
  }

  async function mapBelief() {
    const premise = belief.trim();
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
        body: JSON.stringify({ belief: premise, markets, narratives }),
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

  /* ------------------------------- shell -------------------------------- */

  return (
    <div className="fixed inset-0 z-[100] overflow-y-auto bg-[#0a0a0b] text-fg">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-[420px] bg-[radial-gradient(ellipse_at_top,rgba(242,201,125,0.09),transparent_65%)]"
      />
      <div className="relative mx-auto flex min-h-full w-full max-w-[620px] flex-col px-5 pb-8 pt-5 sm:px-6 sm:pt-7">
        <BrandBar canClose={canClose} onClose={closeSetup} />

        {/* ============================== START ============================== */}
        {step === "start" && (
          <div className="flex flex-1 flex-col justify-center py-8">
            <div className="mx-auto max-w-[480px] text-center">
              <MonoTag>Set-up, your way</MonoTag>
              <h1 className="mt-3 font-display text-[34px] font-semibold leading-[1.08] tracking-[-0.02em] text-fg sm:text-[40px]">
                How do you want to start?
              </h1>
              <p className="mx-auto mt-3 max-w-[400px] text-[14px] leading-relaxed text-dim">
                Two ways in. Everything stays tunable later in{" "}
                <span className="text-fg">Portfolio → Rules</span> — your guardrails, interests and
                feed.
              </p>
            </div>

            <div className="mx-auto mt-8 grid w-full max-w-[540px] gap-3">
              <button
                type="button"
                onClick={() => {
                  setMode("tuned");
                  setStep("markets");
                }}
                className="group relative overflow-hidden rounded-[26px] border border-[#4a3c25] bg-[linear-gradient(135deg,#1d1811_0%,#151310_60%,#121213_100%)] p-5 text-left transition hover:border-[#6a5635] active:scale-[0.995] sm:p-6"
              >
                <span
                  aria-hidden
                  className="pointer-events-none absolute -right-10 -top-14 h-40 w-40 rounded-full bg-[#f2c97d]/[0.09] blur-2xl"
                />
                <div className="relative flex items-center gap-2">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#f2c97d]/15 text-[#f2c97d]">
                    <Sparkles className="h-4 w-4" />
                  </span>
                  <MonoTag className="text-[#c7a468]">~60 seconds</MonoTag>
                </div>
                <h2 className="relative mt-4 font-display text-[24px] font-semibold tracking-tight text-fg">
                  Tune it to me
                </h2>
                <p className="relative mt-2 max-w-[420px] text-[13.5px] leading-relaxed text-dim">
                  A few adaptive questions, one belief, your permission layer — then an optional X
                  import.
                </p>
                <span className="relative mt-5 inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[#f2c97d]">
                  Start tuning <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" />
                </span>
              </button>

              <button
                type="button"
                onClick={chooseNeutral}
                className="group rounded-[26px] border border-line bg-panel p-5 text-left transition hover:border-line2 hover:bg-panel2 active:scale-[0.995] sm:p-6"
              >
                <div className="flex items-center gap-2">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-panel2 text-dim">
                    <Compass className="h-4 w-4" />
                  </span>
                  <MonoTag>Right now</MonoTag>
                </div>
                <h2 className="mt-4 font-display text-[24px] font-semibold tracking-tight text-fg">
                  I know my way
                </h2>
                <p className="mt-2 max-w-[420px] text-[13.5px] leading-relaxed text-dim">
                  Straight to the app with a neutral feed. CRUX learns as you react — save, follow
                  and gate what matters to you.
                </p>
                <span className="mt-5 inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-dim transition group-hover:text-fg">
                  Skip to the app <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" />
                </span>
              </button>
            </div>

            <p className="mt-8 text-center font-mono text-[10px] uppercase tracking-[0.14em] text-mute/70">
              Paper tickets only · No orders · No custody
            </p>
          </div>
        )}

        {/* ============================ STEP SHELL ============================ */}
        {step !== "start" && step !== "finish" && (
          <div className="flex flex-1 flex-col pt-5">
            <div className="flex items-center">
              <button
                type="button"
                onClick={() => {
                  if (step === "markets") setStep("start");
                  else if (step === "narratives") setStep("markets");
                  else if (step === "belief") setStep("narratives");
                  else setStep("belief");
                }}
                aria-label="Go back"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-line bg-panel text-dim transition hover:text-fg"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <div className="flex-1">
                <Dots step={step} />
              </div>
              <span className="h-9 w-9" />
            </div>

            {/* ---------------------------- MARKETS ---------------------------- */}
            {step === "markets" && (
              <div className="flex flex-1 flex-col items-center pt-9 text-center">
                <MonoTag>First — your markets</MonoTag>
                <h1 className="mt-3 font-display text-[32px] font-semibold leading-[1.1] tracking-[-0.02em] text-fg sm:text-[36px]">
                  Where do you play?
                </h1>
                <p className="mt-3 max-w-[400px] text-[13.5px] leading-relaxed text-dim">
                  Pick every market you actually follow. We tune Home and Theses around it — the
                  options come from the asset classes live in Centaur right now.
                </p>
                <div className="mt-7 flex max-w-[440px] flex-wrap justify-center gap-2.5">
                  {MARKETS.map((m) => {
                    const active = markets.includes(m.id);
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => toggle(markets, m.id, setMarkets)}
                        aria-pressed={active}
                        title={m.examples}
                        className={cx(
                          "inline-flex items-center gap-2 rounded-full border px-4 py-2.5 text-[13.5px] font-medium transition active:scale-[0.97]",
                          active
                            ? "border-[#f2ede3] bg-[#f2ede3] text-[#111112]"
                            : "border-line bg-panel text-dim hover:border-line2 hover:text-fg",
                        )}
                      >
                        {active && <Check className="h-3.5 w-3.5" strokeWidth={2.6} />}
                        {m.label}
                      </button>
                    );
                  })}
                </div>
                <p className="mt-5 max-w-[360px] text-[11.5px] leading-relaxed text-mute">
                  Live examples: {MARKETS.map((m) => m.examples).join(" · ")}
                </p>

                <div className="mt-auto w-full max-w-[360px] pt-10">
                  {markets.length > 0 ? (
                    <button
                      type="button"
                      onClick={() => setStep("narratives")}
                      className="w-full rounded-full bg-[#f2ede3] px-5 py-3.5 text-[14px] font-semibold text-[#111112] transition hover:bg-white active:scale-[0.99]"
                    >
                      Continue · {markets.length} selected
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setStep("narratives")}
                      className="w-full rounded-full border border-line bg-panel px-5 py-3.5 text-[14px] font-semibold text-fg transition hover:border-line2"
                    >
                      None of these — next
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => finalize({ mode: "neutral" })}
                    className="mx-auto mt-3 block py-2 text-[12.5px] font-medium text-mute transition hover:text-fg"
                  >
                    Skip the rest
                  </button>
                </div>
              </div>
            )}

            {/* --------------------------- NARRATIVES --------------------------- */}
            {step === "narratives" && (
              <div className="flex flex-1 flex-col items-center pt-9 text-center">
                <MonoTag>Sharpening the picture</MonoTag>
                <h1 className="mt-3 font-display text-[32px] font-semibold leading-[1.1] tracking-[-0.02em] text-fg sm:text-[36px]">
                  What do you believe in?
                </h1>
                <p className="mt-3 max-w-[400px] text-[13.5px] leading-relaxed text-dim">
                  Choose the narratives you think are mispriced. We use them to rank live theses
                  and map your next sentence into a trade.
                </p>
                <div className="mt-7 flex max-w-[500px] flex-wrap justify-center gap-2.5">
                  {TOPICS.map((t) => {
                    const active = narratives.includes(t.id);
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => toggle(narratives, t.id, setNarratives)}
                        aria-pressed={active}
                        title={t.blurb}
                        className={cx(
                          "inline-flex items-center gap-2 rounded-full border px-4 py-2.5 text-[13px] font-medium transition active:scale-[0.97]",
                          active
                            ? "border-[#e7bd78] bg-[#f2c97d] text-[#17130d]"
                            : "border-line bg-panel text-dim hover:border-line2 hover:text-fg",
                        )}
                      >
                        {active && <Check className="h-3.5 w-3.5" strokeWidth={2.6} />}
                        {t.label}
                      </button>
                    );
                  })}
                </div>

                <div className="mt-auto w-full max-w-[360px] pt-10">
                  {narratives.length > 0 ? (
                    <button
                      type="button"
                      onClick={() => setStep("belief")}
                      className="w-full rounded-full bg-[#f2ede3] px-5 py-3.5 text-[14px] font-semibold text-[#111112] transition hover:bg-white active:scale-[0.99]"
                    >
                      Continue · {narratives.length} selected
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setStep("belief")}
                      className="w-full rounded-full border border-line bg-panel px-5 py-3.5 text-[14px] font-semibold text-fg transition hover:border-line2"
                    >
                      None of these — next
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* ----------------------------- BELIEF ----------------------------- */}
            {step === "belief" && (
              <div className="flex flex-1 flex-col items-center pt-9">
                <div className="text-center">
                  <MonoTag>Last one — say it out loud</MonoTag>
                  <h1 className="mt-3 font-display text-[32px] font-semibold leading-[1.1] tracking-[-0.02em] text-fg sm:text-[36px]">
                    What do you believe?
                  </h1>
                  <p className="mx-auto mt-3 max-w-[420px] text-[13.5px] leading-relaxed text-dim">
                    One sentence about the world. CRUX turns it into a premise, maps it to live
                    Centaur theses and shows what would make it wrong.
                  </p>
                </div>

                <div className="mt-6 w-full max-w-[520px]">
                  <div className="rounded-[24px] border border-line bg-panel p-3 transition focus-within:border-[#f2c97d]/45">
                    <textarea
                      ref={areaRef}
                      value={belief}
                      onChange={(e) => {
                        setBelief(e.target.value.slice(0, 280));
                        if (phase === "done" || phase === "error") {
                          setPhase("idle");
                          setResult(null);
                          setError(null);
                        }
                      }}
                      rows={3}
                      placeholder="Rate cuts are coming sooner than the market thinks…"
                      className="w-full resize-none bg-transparent px-2 pt-1 text-[15px] leading-relaxed text-fg outline-none placeholder:text-mute"
                      aria-label="What do you believe?"
                    />
                    <div className="flex items-center justify-between gap-2 px-1 pb-0.5">
                      <span className="font-mono text-[10px] text-mute">{belief.length}/280</span>
                      <button
                        type="button"
                        onClick={() => void mapBelief()}
                        disabled={phase === "loading" || belief.trim().length < 3}
                        className="inline-flex items-center gap-1.5 rounded-full bg-[#f2ede3] px-4 py-2 text-[12.5px] font-semibold text-[#111112] transition hover:bg-white active:scale-[0.98] disabled:opacity-45"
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

                  {phase === "idle" && (
                    <div className="mt-3 flex flex-wrap justify-center gap-1.5">
                      {starters.map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => {
                            setBelief(s);
                            areaRef.current?.focus();
                          }}
                          className="rounded-full border border-line bg-panel/70 px-3 py-1.5 text-[11.5px] text-dim transition hover:border-line2 hover:text-fg"
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  )}

                  {phase === "error" && error && (
                    <div className="mt-3 rounded-[18px] border border-[#4a2a2a] bg-[#2a1718] px-4 py-3 text-[12.5px] leading-relaxed text-[#ff9c96]">
                      {error}
                    </div>
                  )}

                  {phase === "loading" && (
                    <div className="mt-4 flex flex-col items-center rounded-[24px] border border-line bg-panel px-5 py-8 text-center">
                      <LoaderCircle className="h-6 w-6 animate-spin text-[#f2c97d]" />
                      <p className="mt-3 text-[13px] font-medium text-fg">
                        Reading live Centaur theses…
                      </p>
                      <p className="mt-1 text-[12px] text-mute">
                        Ranking titles, statements, must-be-true and wrong-if against your sentence.
                      </p>
                    </div>
                  )}

                  {phase === "done" && result && (
                    <div className="mt-4 space-y-3">
                      <div className="rounded-[24px] border border-line bg-panel p-4 sm:p-5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 font-mono text-[9.5px] uppercase tracking-[0.14em] text-[#f2c97d]">
                            <Sparkles className="h-3.5 w-3.5" /> Starter read
                          </span>
                          <span className="font-mono text-[9.5px] uppercase tracking-[0.1em] text-mute">
                            {result.matchedCount > 0
                              ? `${result.matchedCount} live match${result.matchedCount === 1 ? "" : "es"}`
                              : "No live match yet"}
                          </span>
                        </div>

                        {result.matches.length === 0 ? (
                          <div className="mt-4">
                            <p className="font-display text-[18px] font-semibold leading-snug text-fg">
                              This one is ahead of the live tape.
                            </p>
                            <p className="mt-2 text-[13px] leading-relaxed text-dim">
                              Centaur has no active structured thesis on that sentence yet. We&apos;ll
                              still seed it as your first premise — it stays in My theses, and CRUX
                              only pairs it with real live theses when they exist.
                            </p>
                          </div>
                        ) : (
                          <>
                            {result.matches.slice(0, 1).map((m, idx) => (
                              <div
                                key={m.thesisId}
                                className={cx(
                                  "mt-4 rounded-[18px] border p-4",
                                  idx === 0
                                    ? "border-[#443826] bg-[#17140f]"
                                    : "border-line bg-[#101011]",
                                )}
                              >
                                <div className="flex items-center gap-2.5">
                                  <TickerAvatar symbol={m.symbol} size="sm" />
                                  <div className="min-w-0 flex-1">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      <span className="font-display text-[14px] font-semibold tracking-tight text-fg">
                                        {m.symbol}
                                      </span>
                                      <span className="truncate font-mono text-[10px] text-mute">
                                        {m.name}
                                      </span>
                                      <SideChip side={m.side} />
                                      <span className="rounded-full border border-line bg-panel2 px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.08em] text-[#f2c97d]">
                                        {STRENGTH_LABEL[m.strength] ?? m.strength}
                                      </span>
                                    </div>
                                  </div>
                                </div>
                                <h3 className="mt-3 font-display text-[17px] font-semibold leading-snug tracking-tight text-fg">
                                  {m.title}
                                </h3>
                                <p className="mt-1.5 text-[12.5px] leading-relaxed text-dim">
                                  {m.statement}
                                </p>
                                {m.wrongIf && (
                                  <div className="mt-3 flex items-start gap-2 rounded-[14px] border border-[#3e2626] bg-[#201415] px-3 py-2.5 text-[11.5px] leading-snug text-[#ffb0aa]">
                                    <Target className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                                    <span>
                                      <span className="font-semibold text-[#ff9c96]">Wrong if: </span>
                                      {m.wrongIf}
                                    </span>
                                  </div>
                                )}
                                {idx === 0 && m.matchedTerms && m.matchedTerms.length > 0 && (
                                  <div className="mt-3 flex flex-wrap items-center gap-1.5">
                                    <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-mute">
                                      Shared terms
                                    </span>
                                    {m.matchedTerms.slice(0, 5).map((term) => (
                                      <span
                                        key={term}
                                        className="rounded-full border border-line bg-panel2 px-2 py-0.5 font-mono text-[9.5px] text-dim"
                                      >
                                        {term}
                                      </span>
                                    ))}
                                  </div>
                                )}
                              </div>
                            ))}
                            <p className="mt-3 text-[11.5px] leading-relaxed text-mute">
                              Seeded as your first thesis — we&apos;ll follow the closest live thesis
                              for you and surface the rest
                              {result.matchedCount > 1 ? ` (${result.matchedCount - 1} more match${result.matchedCount - 1 === 1 ? "" : "es"})` : ""}{" "}
                              in My theses.
                            </p>
                          </>
                        )}
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setPhase("idle");
                            setResult(null);
                            setBelief("");
                            setTimeout(() => areaRef.current?.focus(), 30);
                          }}
                          className="inline-flex items-center gap-1.5 rounded-full border border-line px-4 py-2.5 text-[12.5px] font-medium text-dim transition hover:border-line2 hover:text-fg"
                        >
                          <ArrowLeft className="h-3.5 w-3.5" /> Try another
                        </button>
                        <button
                          type="button"
                          onClick={() => setStep("x")}
                          className="inline-flex items-center gap-2 rounded-full bg-[#f2ede3] px-6 py-3 text-[13.5px] font-semibold text-[#111112] transition hover:bg-white active:scale-[0.98]"
                        >
                          Continue <ArrowRight className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  )}

                  {(phase === "idle" || phase === "error") && (
                    <button
                      type="button"
                      onClick={() => setStep("x")}
                      className="mx-auto mt-4 block py-2 text-[12.5px] font-medium text-mute transition hover:text-fg"
                    >
                      {belief.trim() ? "Skip this sentence for now" : "Skip — I'll write one later"}
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* ------------------------------- X -------------------------------- */}
            {step === "x" && (
              <div className="flex flex-1 flex-col items-center pt-9">
                <div className="text-center">
                  <MonoTag>Make it yours</MonoTag>
                  <h1 className="mt-3 font-display text-[32px] font-semibold leading-[1.1] tracking-[-0.02em] text-fg sm:text-[36px]">
                    Connect your X
                  </h1>
                  <p className="mx-auto mt-3 max-w-[410px] text-[13.5px] leading-relaxed text-dim">
                    See which tracked X traders are backing your ideas — and follow the live theses
                    they back. Public data only, via Centaur&apos;s directory.
                  </p>
                </div>

                <div className="mt-6 w-full max-w-[460px]">
                  <div className="mb-3 flex items-center justify-center gap-2">
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#f2ede3] text-[#111112]">
                      <XGlyph className="h-3.5 w-3.5" />
                    </span>
                    <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-mute">
                      Public profile · no X login · no posting
                    </span>
                  </div>
                  <XConnectPanel />
                </div>

                <div className="mt-6 flex w-full max-w-[460px] flex-col items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setStep("finish")}
                    className="w-full rounded-full bg-[#f2ede3] px-5 py-3.5 text-[14px] font-semibold text-[#111112] transition hover:bg-white active:scale-[0.99]"
                  >
                    Continue
                  </button>
                  <button
                    type="button"
                    onClick={() => setStep("finish")}
                    className="inline-flex items-center gap-1.5 py-2 text-[12.5px] font-medium text-mute transition hover:text-fg"
                  >
                    <BookOpen className="h-3.5 w-3.5" /> Skip for now
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ============================== FINISH ============================== */}
        {step === "finish" && (
          <div className="flex flex-1 flex-col justify-center py-8">
            <div className="mx-auto w-full max-w-[500px]">
              <div className="text-center">
                <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-[18px] border border-[#4a3c25] bg-[#1b160f] text-[#f2c97d]">
                  <LogoMark className="h-6 w-6" />
                </span>
                <MonoTag className="mt-5 block">You&apos;re set</MonoTag>
                <h1 className="mt-3 font-display text-[34px] font-semibold leading-[1.08] tracking-[-0.02em] text-fg sm:text-[38px]">
                  Your universe is ready.
                </h1>
                <p className="mx-auto mt-3 max-w-[380px] text-[13.5px] leading-relaxed text-dim">
                  Here&apos;s what CRUX will keep in mind. Nothing here is locked — retune it anytime
                  from Portfolio → Rules.
                </p>
              </div>

              <div className="mt-7 divide-y divide-line rounded-[26px] border border-line bg-panel px-5">
                <div className="flex items-start justify-between gap-4 py-4">
                  <div>
                    <MonoTag>Mode</MonoTag>
                    <p className="mt-1 text-[13.5px] font-medium text-fg">
                      {mode === "tuned" ? "Tuned to your beliefs" : "Neutral feed"}
                    </p>
                  </div>
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#6fd6a7]/12 text-[#83deb7]">
                    <Check className="h-3.5 w-3.5" strokeWidth={2.8} />
                  </span>
                </div>
                <div className="flex items-start justify-between gap-4 py-4">
                  <div className="min-w-0">
                    <MonoTag>Markets</MonoTag>
                    <p className="mt-1 text-[13.5px] font-medium leading-snug text-fg">
                      {markets.length > 0
                        ? markets
                            .map((id) => MARKETS.find((m) => m.id === id)?.label ?? id)
                            .join(" · ")
                        : "All markets"}
                    </p>
                  </div>
                  <span className="shrink-0 font-mono text-[11px] text-mute">
                    {markets.length > 0 ? `${markets.length} tracked` : "neutral"}
                  </span>
                </div>
                <div className="flex items-start justify-between gap-4 py-4">
                  <div className="min-w-0">
                    <MonoTag>Narratives</MonoTag>
                    <p className="mt-1 text-[13.5px] font-medium leading-snug text-fg">
                      {narratives.length > 0
                        ? narratives
                            .map((id) => TOPICS.find((t) => t.id === id)?.label ?? id)
                            .join(" · ")
                        : "No narratives picked yet"}
                    </p>
                  </div>
                  <span className="shrink-0 font-mono text-[11px] text-mute">
                    {narratives.length > 0 ? `${narratives.length} tracked` : "—"}
                  </span>
                </div>
                <div className="py-4">
                  <MonoTag>First thesis</MonoTag>
                  {belief.trim() ? (
                    <p className="mt-1 text-[13.5px] font-medium leading-snug text-fg">
                      “{belief.trim()}”{" "}
                      {result?.matches[0] && (
                        <>
                          <span className="font-normal text-dim">→ closest live thesis</span>{" "}
                          {result.matches[0].symbol}: {result.matches[0].title}
                        </>
                      )}
                    </p>
                  ) : (
                    <p className="mt-1 text-[13px] text-mute">
                      Not written yet — add one anytime with the + button.
                    </p>
                  )}
                </div>
                <div className="flex items-start justify-between gap-4 py-4">
                  <div className="min-w-0">
                    <MonoTag>X account</MonoTag>
                    <p className="mt-1 text-[13.5px] font-medium text-fg">
                      {app.profile.handle ? `@${app.profile.handle}` : "Not connected"}
                    </p>
                  </div>
                  {app.profile.handle ? (
                    <span className="shrink-0 font-mono text-[11px] text-[#83deb7]">connected</span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setStep("x")}
                      className="shrink-0 font-mono text-[10.5px] uppercase tracking-[0.08em] text-[#f2c97d] hover:underline"
                    >
                      Connect
                    </button>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={() => finalize()}
                disabled={busyFinish}
                className="mt-5 flex w-full items-center justify-center gap-2 rounded-full bg-[#f2ede3] px-5 py-3.5 text-[14.5px] font-semibold text-[#111112] transition hover:bg-white active:scale-[0.99] disabled:opacity-60"
              >
                {busyFinish ? (
                  <LoaderCircle className="h-4 w-4 animate-spin" />
                ) : (
                  <>Enter CRUX <ArrowRight className="h-4 w-4" /></>
                )}
              </button>
              <p className="mt-3 text-center font-mono text-[10px] uppercase tracking-[0.12em] text-mute/70">
                You can replay this setup from your profile pill or Rules
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
