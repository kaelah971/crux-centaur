"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  ArrowRight,
  Check,
  LoaderCircle,
  ShieldCheck,
} from "lucide-react";
import {
  disconnectX,
  reconnectX,
  useAppState,
} from "@/lib/app-store";
import { fmtCompact, fmtPct, fmtPercentPlain } from "@/lib/format";
import { showToast } from "@/lib/toast-store";
import { closeXConnect, useXConnect } from "@/lib/ui-store";
import type { XLookupResponse } from "@/lib/types";
import { Avatar, InlineError, Sheet, TickerAvatar, XGlyph } from "./primitives";
import { SideChip } from "./primitives";

function cleanHandleClient(raw: string): string {
  let v = raw.trim();
  const url = v.match(/^(?:https?:\/\/)?(?:www\.)?(?:x|twitter)\.com\/@?([A-Za-z0-9_]{1,30})\/?$/i);
  if (url) v = url[1];
  return v.replace(/^@+/, "").replace(/[^A-Za-z0-9_]/g, "").slice(0, 30);
}

export function XConnectPanel({
  onImported,
  onSkip,
  initialHandle = "",
}: {
  onImported?: (data: XLookupResponse) => void;
  onSkip?: () => void;
  initialHandle?: string;
}) {
  const app = useAppState();
  const profile = app.profile;
  const connected = Boolean(profile.handle && profile.traderId && app.hydrated);
  const autoHandle = cleanHandleClient(initialHandle);
  const switchingAccount =
    Boolean(autoHandle) &&
    autoHandle.toLowerCase() !== (profile.handle ?? "").toLowerCase();
  const willAutoLookup = Boolean(autoHandle) && (!connected || switchingAccount);
  // Auto-lookups from Search initialise as "loading" so the effect only runs async work.
  const [handle, setHandle] = useState(willAutoLookup ? autoHandle : (profile.handle ?? ""));
  const [phase, setPhase] = useState<"idle" | "loading" | "found" | "error">(
    willAutoLookup ? "loading" : "idle",
  );
  const [lookingUp, setLookingUp] = useState(willAutoLookup ? autoHandle : "");
  const [result, setResult] = useState<XLookupResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const autoRan = useRef(false);

  async function runLookup(h: string) {
    try {
      const res = await fetch(`/api/x/lookup?handle=${encodeURIComponent(h)}`, { cache: "no-store" });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        setError(
          json?.error?.message ??
            `We couldn't look up @${h} right now. Try again in a moment.`,
        );
        setPhase("error");
        return;
      }
      setResult(json as XLookupResponse);
      setPhase("found");
    } catch {
      setError("Network error while looking up that X account. Check your connection and try again.");
      setPhase("error");
    }
  }

  function lookup(raw: string) {
    const h = cleanHandleClient(raw);
    if (!h) {
      setError("Enter an X handle like @KillaXBT or @aleabitoreddit.");
      setPhase("error");
      return;
    }
    setError(null);
    setResult(null);
    setLookingUp(h);
    setPhase("loading");
    void runLookup(h);
  }

  useEffect(() => {
    if (!willAutoLookup || autoRan.current) return;
    autoRan.current = true;
    void runLookup(autoHandle);
  }, [willAutoLookup, autoHandle]);

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    lookup(handle);
  }

  function importAccount(data: XLookupResponse) {
    reconnectX({
      traderId: data.profile.traderId,
      name: data.profile.name || data.profile.handle,
      handle: data.profile.handle,
      avatarUrl: data.profile.avatarUrl,
      followers: data.profile.followers,
      platform: data.profile.platform || "X",
    });
    showToast(`@${data.profile.handle} connected`, {
      detail:
        data.callCount > 0
          ? `${data.callCount} call${data.callCount === 1 ? "" : "s"} on record in the last 90 days.`
          : "Centaur tracks this account. Calls will appear as they are recorded.",
      tone: "ok",
    });
    onImported?.(data);
  }

  if (connected && !editing && !willAutoLookup) {
    const followedCount = app.followedThesisIds.length;
    return (
      <div className="space-y-4">
        <div className="rounded-[24px] border border-line bg-panel p-5">
          <div className="flex items-start gap-3.5">
            <Avatar src={profile.avatarUrl} name={profile.name} size={54} />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className="truncate font-display text-[18px] font-semibold tracking-tight text-fg">
                  {profile.name}
                </span>
                <span className="inline-flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full bg-[#6fd6a7]/15 text-[#0a7a57]">
                  <Check className="h-3 w-3" strokeWidth={3} />
                </span>
              </div>
              <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[12.5px] text-mute">
                <span>@{profile.handle}</span>
                {typeof profile.followers === "number" && (
                  <>
                    <span className="text-mute/40">·</span>
                    <span>{fmtCompact(profile.followers)} followers</span>
                  </>
                )}
              </div>
              <p className="mt-2 text-[12px] leading-relaxed text-mute">
                Verified against Centaur&apos;s tracked X directory.{" "}
                {followedCount > 0
                  ? `Following ${followedCount} live ${followedCount === 1 ? "thesis" : "theses"} from your feed.`
                  : "Recent calls on this account are linked to your profile."}
              </p>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setEditing(true);
                setPhase("idle");
                setHandle("");
                setTimeout(() => inputRef.current?.focus(), 30);
              }}
              className="rounded-full border border-line bg-panel2 px-4 py-2 text-[12.5px] font-medium text-fg transition hover:border-line2"
            >
              Use another handle
            </button>
            <button
              type="button"
              onClick={() => {
                disconnectX();
                setEditing(false);
                setResult(null);
                setPhase("idle");
                showToast("X account disconnected");
              }}
              className="rounded-full border border-line px-4 py-2 text-[12.5px] font-medium text-mute transition hover:text-fg"
            >
              Disconnect
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {phase === "loading" ? (
        <div className="flex flex-col items-center justify-center rounded-[24px] border border-line bg-panel px-5 py-12 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-[#5b48f5]/15 text-[#5b48f5]">
            <LoaderCircle className="h-6 w-6 animate-spin" />
          </span>
          <p className="mt-4 font-display text-[16px] font-semibold text-fg">
            Reading @{lookingUp}&apos;s recent calls…
          </p>
          <p className="mt-1.5 text-[12.5px] text-mute">
            Looking up the public profile, 30D track record and positions in Centaur.
          </p>
        </div>
      ) : phase === "found" && result ? (
        <div className="space-y-3">
          <div className="rounded-[24px] border border-line bg-panel p-5">
            <div className="flex items-start gap-3.5">
              <Avatar src={result.profile.avatarUrl} name={result.profile.name} size={54} />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="truncate font-display text-[18px] font-semibold tracking-tight text-fg">
                    {result.profile.name}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full border border-line bg-panel2 px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.1em] text-mute">
                    <XGlyph className="h-2.5 w-2.5" /> X
                  </span>
                </div>
                <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[12.5px] text-mute">
                  <span>@{result.profile.handle}</span>
                  {typeof result.profile.followers === "number" && (
                    <>
                      <span className="text-mute/40">·</span>
                      <span>{fmtCompact(result.profile.followers)} followers</span>
                    </>
                  )}
                </div>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2">
              <div className="rounded-[16px] border border-line bg-[#f4f2fc] px-3 py-2.5">
                <div className="font-mono text-[9px] uppercase tracking-[0.12em] text-mute">
                  30D win rate
                </div>
                <div className="mt-1 font-display text-[17px] font-semibold text-fg">
                  {result.performance?.winRatePct != null
                    ? `${fmtPercentPlain(result.performance.winRatePct, 1)}`
                    : "—"}
                </div>
              </div>
              <div className="rounded-[16px] border border-line bg-[#f4f2fc] px-3 py-2.5">
                <div className="font-mono text-[9px] uppercase tracking-[0.12em] text-mute">
                  Scored 30D
                </div>
                <div className="mt-1 font-display text-[17px] font-semibold text-fg">
                  {result.performance?.scoredCount ?? "—"}
                </div>
              </div>
              <div className="rounded-[16px] border border-line bg-[#f4f2fc] px-3 py-2.5">
                <div className="font-mono text-[9px] uppercase tracking-[0.12em] text-mute">
                  Calls · 90D
                </div>
                <div className="mt-1 font-display text-[17px] font-semibold text-fg">
                  {result.callCount}
                </div>
              </div>
            </div>

            {result.calls.length > 0 ? (
              <div className="mt-4">
                <div className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-mute">
                  Latest calls · last 90 days
                </div>
                <ul className="mt-2 space-y-2">
                  {result.calls.slice(0, 3).map((c) => (
                    <li key={c.positionId} className="flex items-start gap-2.5">
                      <TickerAvatar symbol={c.symbol} size="xs" />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-[11px] font-semibold text-fg">
                            {c.symbol}
                          </span>
                          <SideChip side={c.direction} />
                          {c.returnPct != null && c.returnWindow && (
                            <span
                              className={`ml-auto shrink-0 font-mono text-[10.5px] font-semibold ${
                                c.returnPct >= 0 ? "text-[#0a8f68]" : "text-[#d23c50]"
                              }`}
                            >
                              {fmtPct(c.returnPct, 1)} · {c.returnWindow}
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 truncate text-[12px] text-dim">
                          {c.name} · opened{" "}
                          {new Intl.DateTimeFormat("en-US", {
                            month: "short",
                            day: "numeric",
                            timeZone: "UTC",
                          }).format(new Date(c.openAt))}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <p className="mt-4 text-[12px] leading-relaxed text-mute">
                No calls recorded for this account in the last 90 days.
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={() => importAccount(result)}
            className="w-full rounded-full bg-[#5b48f5] px-5 py-3.5 text-[14px] font-semibold text-white transition hover:bg-[#4a38e0] active:scale-[0.99]"
          >
            Connect @{result.profile.handle}
          </button>
          <button
            type="button"
            onClick={() => {
              setResult(null);
              setPhase("idle");
              setError(null);
              setTimeout(() => inputRef.current?.focus(), 30);
            }}
            className="w-full rounded-full border border-line px-5 py-3 text-[13.5px] font-medium text-dim transition hover:border-line2 hover:text-fg"
          >
            Not me — try another handle
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          <form onSubmit={onSubmit} className="space-y-3">
            <label className="flex h-[52px] items-center gap-2 rounded-full border border-line bg-panel px-4 transition focus-within:border-[#4a38e0]/50">
              <span className="font-mono text-[15px] text-mute">@</span>
              <input
                ref={inputRef}
                value={handle}
                onChange={(e) => setHandle(e.target.value)}
                placeholder="handle"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                inputMode="text"
                aria-label="X handle"
                className="min-w-0 flex-1 bg-transparent text-[14.5px] text-fg outline-none placeholder:text-mute"
              />
              <button
                type="submit"
                aria-label="Look up X account"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#5b48f5] text-white transition hover:bg-[#4a38e0] active:scale-95 disabled:opacity-50"
                disabled={!handle.trim()}
              >
                <ArrowRight className="h-4 w-4" />
              </button>
            </label>
          </form>

          {phase === "error" && error && <InlineError message={error} />}

          <div className="rounded-[20px] border border-line bg-panel/60 px-4 py-3.5">
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#0a7a57]" />
              <p className="text-[12px] leading-relaxed text-mute">
                Uses Centaur&apos;s tracked X directory — public profile, audience and 30D track
                record only. No X login, no posting, no DMs. If a handle isn&apos;t tracked yet,
                CRUX says so instead of inventing a profile.
              </p>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              <span className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-mute">
                Tracked examples
              </span>
              {["KillaXBT", "aleabitoreddit", "CryptoMichNL"].map((example) => (
                <button
                  key={example}
                  type="button"
                  onClick={() => {
                    setHandle(example);
                    void lookup(example);
                  }}
                  className="rounded-full border border-line bg-panel2 px-2.5 py-1 font-mono text-[10.5px] text-dim transition hover:border-line2 hover:text-fg"
                >
                  @{example}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {onSkip && (
        <button
          type="button"
          onClick={onSkip}
          className="mx-auto block text-[12.5px] font-medium text-mute transition hover:text-fg"
        >
          Skip for now
        </button>
      )}
    </div>
  );
}

/** Global bottom-sheet opened from headers, rules tab and checklist. */
export function XConnectSheet() {
  const { open, reason, initialHandle } = useXConnect();
  const onClose = () => closeXConnect();
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={
        <span className="flex items-center gap-2">
          <XGlyph className="h-4 w-4 text-fg" /> Connect your X
        </span>
      }
      subtitle={
        reason === "checklist"
          ? "Unlock the Connect X step with your tracked account's public profile and recent calls."
          : "Connect your tracked X account. Public profile, 30D record and recent calls only."
      }
    >
      <XConnectPanel initialHandle={initialHandle} />
    </Sheet>
  );
}
