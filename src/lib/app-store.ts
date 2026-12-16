// Personal CRUX memory: onboarding profile, X identity, saved/followed theses,
// created beliefs and watchlist. Persisted on-device (localStorage) and shared
// across every tab via useSyncExternalStore.
//
// This is intentionally client-side: no account, no custody, no extra backend.
// Centaur data (theses, assets, tickets, ledger) stays the single source of truth.

import { useSyncExternalStore } from "react";

export const APP_STATE_KEY = "crux.app.v1";

export type OnboardingMode = "tuned" | "neutral";

export interface AppProfile {
  name: string;
  handle: string | null;
  traderId: number | null;
  avatarUrl: string | null;
  followers: number | null;
  platform: string | null;
  mode: OnboardingMode;
  onboarded: boolean;
  markets: string[];
  narratives: string[];
  belief: string;
  createdAt: string | null;
}

export interface CreatedThesis {
  id: string;
  text: string;
  createdAt: string;
  source: "onboarding" | "composer";
  matchedThesisId: number | null;
  matchedAssetId: number | null;
  matchedSymbol: string | null;
  matchedTitle: string | null;
  matchedCount: number;
}

export interface AppState {
  version: 1;
  hydrated: boolean;
  profile: AppProfile;
  savedThesisIds: number[];
  followedThesisIds: number[];
  archivedThesisIds: number[];
  savedAssetIds: number[];
  created: CreatedThesis[];
  archivedCreatedIds: string[];
}

export const DEFAULT_PROFILE: AppProfile = {
  name: "Explorer",
  handle: null,
  traderId: null,
  avatarUrl: null,
  followers: null,
  platform: null,
  mode: "neutral",
  onboarded: false,
  markets: [],
  narratives: [],
  belief: "",
  createdAt: null,
};

export const DEFAULT_APP_STATE: AppState = {
  version: 1,
  hydrated: false,
  profile: DEFAULT_PROFILE,
  savedThesisIds: [],
  followedThesisIds: [],
  archivedThesisIds: [],
  savedAssetIds: [],
  created: [],
  archivedCreatedIds: [],
};

const listeners = new Set<() => void>();
let cachedRaw: string | null = null;
let cachedState: AppState = DEFAULT_APP_STATE;
let hasCache = false;

function uniqueNumbers(value: unknown): number[] {
  if (!Array.isArray(value)) return [];
  return Array.from(
    new Set(value.filter((n): n is number => typeof n === "number" && Number.isInteger(n) && n > 0)),
  );
}

function uniqueStrings(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return Array.from(new Set(value.filter((s): s is string => typeof s === "string" && s.length > 0)));
}

function normalizeCreated(value: unknown): CreatedThesis[] {
  if (!Array.isArray(value)) return [];
  const out: CreatedThesis[] = [];
  for (const raw of value.slice(0, 100)) {
    if (!raw || typeof raw !== "object") continue;
    const r = raw as Record<string, unknown>;
    const text = typeof r.text === "string" ? r.text.trim().slice(0, 500) : "";
    if (!text) continue;
    out.push({
      id: typeof r.id === "string" && r.id ? r.id.slice(0, 80) : `premise_${out.length + 1}`,
      text,
      createdAt: typeof r.createdAt === "string" ? r.createdAt : new Date(0).toISOString(),
      source: r.source === "onboarding" ? "onboarding" : "composer",
      matchedThesisId: typeof r.matchedThesisId === "number" ? r.matchedThesisId : null,
      matchedAssetId: typeof r.matchedAssetId === "number" ? r.matchedAssetId : null,
      matchedSymbol: typeof r.matchedSymbol === "string" ? r.matchedSymbol : null,
      matchedTitle: typeof r.matchedTitle === "string" ? r.matchedTitle : null,
      matchedCount: typeof r.matchedCount === "number" ? r.matchedCount : 0,
    });
  }
  return out;
}

function sanitize(input: unknown): AppState {
  const raw = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const p = (raw.profile && typeof raw.profile === "object" ? raw.profile : {}) as Record<string, unknown>;
  const mode: OnboardingMode = p.mode === "tuned" ? "tuned" : "neutral";
  const profile: AppProfile = {
    name:
      typeof p.name === "string" && p.name.trim()
        ? p.name.trim().slice(0, 48)
        : p.handle && typeof p.handle === "string"
          ? p.handle.slice(0, 48)
          : "Explorer",
    handle: typeof p.handle === "string" && p.handle ? p.handle.replace(/^@/, "").slice(0, 30) : null,
    traderId: typeof p.traderId === "number" && Number.isInteger(p.traderId) ? p.traderId : null,
    avatarUrl: typeof p.avatarUrl === "string" && /^https:\/\//.test(p.avatarUrl) ? p.avatarUrl : null,
    followers: typeof p.followers === "number" && Number.isFinite(p.followers) ? p.followers : null,
    platform: typeof p.platform === "string" ? p.platform.slice(0, 20) : null,
    mode,
    onboarded: p.onboarded === true,
    markets: uniqueStrings(p.markets).slice(0, 12),
    narratives: uniqueStrings(p.narratives).slice(0, 12),
    belief: typeof p.belief === "string" ? p.belief.trim().slice(0, 400) : "",
    createdAt: typeof p.createdAt === "string" ? p.createdAt : null,
  };
  return {
    version: 1,
    hydrated: true,
    profile,
    savedThesisIds: uniqueNumbers(raw.savedThesisIds),
    followedThesisIds: uniqueNumbers(raw.followedThesisIds),
    archivedThesisIds: uniqueNumbers(raw.archivedThesisIds),
    savedAssetIds: uniqueNumbers(raw.savedAssetIds),
    created: normalizeCreated(raw.created),
    archivedCreatedIds: uniqueStrings(raw.archivedCreatedIds),
  };
}

function readSnapshot(): AppState {
  if (typeof window === "undefined") return DEFAULT_APP_STATE;
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(APP_STATE_KEY);
  } catch {
    return { ...cachedState, hydrated: true };
  }
  if (hasCache && raw === cachedRaw) return cachedState;
  hasCache = true;
  cachedRaw = raw;
  if (!raw) {
    cachedState = { ...DEFAULT_APP_STATE, hydrated: true };
    return cachedState;
  }
  try {
    cachedState = sanitize(JSON.parse(raw));
  } catch {
    cachedState = { ...DEFAULT_APP_STATE, hydrated: true };
  }
  return cachedState;
}

function subscribe(onChange: () => void): () => void {
  listeners.add(onChange);
  const onStorage = (event: StorageEvent) => {
    if (event.key === APP_STATE_KEY || event.key === null) {
      hasCache = false;
      onChange();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", onStorage);
  };
}

const getServerSnapshot = (): AppState => DEFAULT_APP_STATE;

/** React hook: the on-device CRUX profile + saved ideas, synced across every component. */
export function useAppState(): AppState {
  return useSyncExternalStore(subscribe, readSnapshot, getServerSnapshot);
}

function persist(next: AppState): AppState {
  const toStore: AppState = { ...next, hydrated: true };
  const raw = JSON.stringify(toStore);
  cachedState = toStore;
  cachedRaw = raw;
  hasCache = true;
  try {
    window.localStorage.setItem(APP_STATE_KEY, raw);
  } catch {
    // Private mode: memory still applies for this session.
  }
  listeners.forEach((listener) => listener());
  return toStore;
}

/** Update the on-device memory. Safe to call from event handlers only. */
export function updateAppState(updater: (current: AppState) => AppState): void {
  const current = readSnapshot();
  persist(updater(current));
}

export function toggleInList(list: number[], id: number): number[] {
  return list.includes(id) ? list.filter((n) => n !== id) : [id, ...list];
}

export function toggleValue(list: string[], value: string): string[] {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
}

export function toggleSavedThesis(id: number): boolean {
  let nowSaved = false;
  updateAppState((s) => {
    nowSaved = !s.savedThesisIds.includes(id);
    return {
      ...s,
      savedThesisIds: toggleInList(s.savedThesisIds, id),
      archivedThesisIds: s.archivedThesisIds.filter((n) => n !== id),
    };
  });
  return nowSaved;
}

export function toggleFollowedThesis(id: number): boolean {
  let nowFollowed = false;
  updateAppState((s) => {
    nowFollowed = !s.followedThesisIds.includes(id);
    return {
      ...s,
      followedThesisIds: toggleInList(s.followedThesisIds, id),
      archivedThesisIds: s.archivedThesisIds.filter((n) => n !== id),
    };
  });
  return nowFollowed;
}

export function toggleArchivedThesis(id: number): void {
  updateAppState((s) => ({
    ...s,
    archivedThesisIds: toggleInList(s.archivedThesisIds, id),
  }));
}

export function toggleArchivedCreated(id: string): void {
  updateAppState((s) => ({
    ...s,
    archivedCreatedIds: toggleValue(s.archivedCreatedIds, id),
  }));
}

export function toggleSavedAsset(id: number): boolean {
  let nowSaved = false;
  updateAppState((s) => {
    nowSaved = !s.savedAssetIds.includes(id);
    return { ...s, savedAssetIds: toggleInList(s.savedAssetIds, id) };
  });
  return nowSaved;
}

export function addCreatedThesis(input: {
  text: string;
  source: "onboarding" | "composer";
  matchedThesisId?: number | null;
  matchedAssetId?: number | null;
  matchedSymbol?: string | null;
  matchedTitle?: string | null;
  matchedCount?: number;
}): CreatedThesis {
  const now = new Date().toISOString();
  const entry: CreatedThesis = {
    id: `premise_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
    text: input.text.trim().slice(0, 500),
    createdAt: now,
    source: input.source,
    matchedThesisId: input.matchedThesisId ?? null,
    matchedAssetId: input.matchedAssetId ?? null,
    matchedSymbol: input.matchedSymbol ?? null,
    matchedTitle: input.matchedTitle ?? null,
    matchedCount: input.matchedCount ?? 0,
  };
  updateAppState((s) => ({
    ...s,
    created: [entry, ...s.created].slice(0, 100),
    followedThesisIds:
      entry.matchedThesisId != null && !s.followedThesisIds.includes(entry.matchedThesisId)
        ? [entry.matchedThesisId, ...s.followedThesisIds]
        : s.followedThesisIds,
  }));
  return entry;
}

export function reconnectX(input: {
  traderId: number;
  name: string;
  handle: string;
  avatarUrl: string | null;
  followers: number | null;
  platform: string;
  followThesisIds?: number[];
}): void {
  updateAppState((s) => ({
    ...s,
    profile: {
      ...s.profile,
      name: input.name || input.handle,
      handle: input.handle,
      traderId: input.traderId,
      avatarUrl: input.avatarUrl,
      followers: input.followers,
      platform: input.platform,
    },
    followedThesisIds: Array.from(new Set([...s.followedThesisIds, ...(input.followThesisIds ?? [])])),
  }));
}

export function disconnectX(): void {
  updateAppState((s) => ({
    ...s,
    profile: {
      ...s.profile,
      handle: null,
      traderId: null,
      avatarUrl: null,
      followers: null,
      platform: null,
    },
  }));
}

export function reopenOnboarding(): void {
  updateAppState((s) => ({
    ...s,
    profile: {
      ...s.profile,
      onboarded: false,
    },
  }));
}

export function completeOnboarding(input: {
  mode: OnboardingMode;
  name?: string;
  markets: string[];
  narratives: string[];
  belief: string;
  handle?: string | null;
  traderId?: number | null;
  avatarUrl?: string | null;
  followers?: number | null;
  platform?: string | null;
}): void {
  updateAppState((s) => {
    const hasX = input.handle !== undefined;
    const nextHandle = hasX ? (input.handle ?? null) : s.profile.handle;
    const nextName =
      input.name ||
      (nextHandle ? nextHandle : s.profile.name || "Explorer");
    return {
      ...s,
      profile: {
        ...s.profile,
        mode: input.mode,
        onboarded: true,
        name: nextName,
        handle: nextHandle,
        traderId: hasX ? (input.traderId ?? null) : s.profile.traderId,
        avatarUrl: hasX ? (input.avatarUrl ?? null) : s.profile.avatarUrl,
        followers: hasX ? (input.followers ?? null) : s.profile.followers,
        platform: hasX ? (input.platform ?? null) : s.profile.platform,
        markets: input.markets,
        narratives: input.narratives,
        belief: input.belief.trim().slice(0, 400),
        createdAt: s.profile.createdAt ?? new Date().toISOString(),
      },
    };
  });
}

/** For tests/tools: read the raw snapshot without React. */
export function getAppStateSnapshot(): AppState {
  return readSnapshot();
}
