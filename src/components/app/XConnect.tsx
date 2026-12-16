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
import { fmtCompact, fmtPercentPlain } from "@/lib/format";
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
      followThesisIds: data.theses.map((t) => t.thesisId),
    });
    showToast(`@${data.profile.handle} connected`, {
      detail:
        data.theses.length > 0
          ? `Following ${data.theses.length} live ${data.theses.length === 1 ? "thesis" : "theses"} they back.`
          : "Centaur tracks this account. New theses will appear as they are backed.",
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
                <span className="inline-flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full bg-[#6fd6a7]/15 text-[#83deb7]">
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
                Verified against Centaur&apos;s tracked X directory. Following {followedCount} live{" "}
                {followedCount === 1 ? "thesis" : "theses"} from your feed.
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
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-[#f2c97d]/12 text-[#f2c97d]">
            <LoaderCircle className="h-6 w-6 animate-spin" />
          </span>
          <p className="mt-4 font-display text-[16px] font-semibold text-fg">
            Reading @{lookingUp}&apos;s tracked theses…
          </p>
          <p className="mt-1.5 text-[12.5px] text-mute">
            Looking up the public profile and 30D track record in Centaur.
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
              <div className="rounded-[16px] border border-line bg-[#0e0e10] px-3 py-2.5">
                <div className="font-mono text-[9px] uppercase tracking-[0.12em] text-mute">
                  30D win rate
                </div>
                <div className="mt-1 font-display text-[17px] font-semibold text-fg">
                  {result.performance?.winRatePct != null
                    ? `${fmtPercentPlain(result.performance.winRatePct, 1)}`
                    : "—"}
                </div>
              </div>
              <div className="rounded-[16px] border border-line bg-[#0e0e10] px-3 py-2.5">
                <div className="font-mono text-[9px] uppercase tracking-[0.12em] text-mute">
                  Scored 30D
                </div>
                <div className="mt-1 font-display text-[17px] font-semibold text-fg">
                  {result.performance?.scoredCount ?? "—"}
                </div>
              </div>
              <div className="rounded-[16px] border border-line bg-[#0e0e10] px-3 py-2.5">
                <div className="font-mono text-[9px] uppercase tracking-[0.12em] text-mute">
                  Live theses
                </div>
                <div className="mt-1 font-display text-[17px] font-semibold text-fg">
                  {result.theses.length}
                </div>
              </div>
            </div>

            {result.theses.length > 0 ? (
              <div className="mt-4">
                <div className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-mute">
                  Top live theses they back
                </div>
                <ul className="mt-2 space-y-2">
                  {result.theses.slice(0, 3).map((t) => (
                    <li key={t.thesisId} className="flex items-start gap-2.5">
                      <TickerAvatar symbol={t.symbol} size="xs" />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-[11px] font-semibold text-fg">
                            {t.symbol}
                          </span>
                          <SideChip side={t.side} />
                        </div>
                        <p className="mt-0.5 line-clamp-1 text-[12px] text-dim">{t.title}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <p className="mt-4 text-[12px] leading-relaxed text-mute">
                This account is tracked, but has no active structured theses right now.
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={() => importAccount(result)}
            className="w-full rounded-full bg-[#f2ede3] px-5 py-3.5 text-[14px] font-semibold text-[#111112] transition hover:bg-white active:scale-[0.99]"
          >
            Import @{result.profile.handle}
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
            <label className="flex h-[52px] items-center gap-2 rounded-full border border-line bg-panel px-4 transition focus-within:border-[#f2c97d]/50">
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
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#f2ede3] text-[#111112] transition hover:bg-white active:scale-95 disabled:opacity-50"
                disabled={!handle.trim()}
              >
                <ArrowRight className="h-4 w-4" />
              </button>
            </label>
          </form>

          {phase === "error" && error && <InlineError message={error} />}

          <div className="rounded-[20px] border border-line bg-panel/60 px-4 py-3.5">
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#83deb7]" />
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
          ? "Unlock the Connect X step and follow the live theses backed by your tracked account."
          : "Follow the live theses backed by your tracked X account. Public data only."
      }
    >
      <XConnectPanel initialHandle={initialHandle} />
    </Sheet>
  );
}
