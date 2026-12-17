// Saved trading rules ("memory" for the gate).
// Persisted in localStorage so the rules a trader sets stay applied across every sheet,
// page and visit — verdicts and suggestions are always evaluated against the saved rules.

import { useSyncExternalStore } from "react";
import {
  DEFAULT_GUARDRAIL_POLICY,
  policyForPreset,
  sanitizePolicy,
  type PolicyPresetId,
} from "./policy-engine";
import type { GuardrailPolicy } from "./types";

export type RulesPresetId = PolicyPresetId | "custom";

export interface RulesState {
  presetId: RulesPresetId;
  policy: GuardrailPolicy;
  /** True once the trader has explicitly saved/tuned rules on this device. */
  stored: boolean;
}

export const RULES_STORAGE_KEY = "crux.rules.v1";

const DEFAULT_RULES: RulesState = {
  presetId: "discipline",
  policy: { ...DEFAULT_GUARDRAIL_POLICY },
  stored: false,
};

const listeners = new Set<() => void>();
let cachedRaw: string | null = null;
let cachedState: RulesState = DEFAULT_RULES;
let hasCache = false;

function readSnapshot(): RulesState {
  if (typeof window === "undefined") return DEFAULT_RULES;
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(RULES_STORAGE_KEY);
  } catch {
    return cachedState;
  }
  if (hasCache && raw === cachedRaw) return cachedState;
  hasCache = true;
  cachedRaw = raw;
  if (!raw) {
    cachedState = DEFAULT_RULES;
    return cachedState;
  }
  try {
    const parsed = JSON.parse(raw) as { presetId?: unknown; policy?: unknown };
    const rawPreset = parsed?.presetId;
    const presetId: RulesPresetId =
      rawPreset === "discipline" ||
      rawPreset === "explorer" ||
      rawPreset === "contrarian" ||
      rawPreset === "custom"
        ? rawPreset
        : "discipline";
    cachedState = { presetId, policy: sanitizePolicy(parsed?.policy), stored: true };
  } catch {
    cachedState = DEFAULT_RULES;
  }
  return cachedState;
}

function subscribe(onChange: () => void): () => void {
  listeners.add(onChange);
  const onStorage = (event: StorageEvent) => {
    if (event.key === RULES_STORAGE_KEY || event.key === null) {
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

const getServerSnapshot = (): RulesState => DEFAULT_RULES;

/** React hook: the trader's saved rules, synced across every component and tab. */
export function useRules(): RulesState {
  return useSyncExternalStore(subscribe, readSnapshot, getServerSnapshot);
}

/** Save rules to memory (localStorage) and broadcast the change to every listener. */
export function saveRules(policy: GuardrailPolicy, presetId: RulesPresetId): void {
  const safe = sanitizePolicy(policy);
  const next: RulesState = { presetId, policy: safe, stored: true };
  const raw = JSON.stringify(next);
  cachedState = next;
  cachedRaw = raw;
  hasCache = true;
  try {
    window.localStorage.setItem(RULES_STORAGE_KEY, raw);
  } catch {
    // Storage may be unavailable (private mode); the in-memory cache still applies.
  }
  listeners.forEach((listener) => listener());
}

export function resetRules(): void {
  saveRules(DEFAULT_GUARDRAIL_POLICY, "discipline");
}

export function rulesLabel(presetId: RulesPresetId): string {
  if (presetId === "discipline") return "Discipline";
  if (presetId === "explorer") return "Explorer";
  if (presetId === "contrarian") return "Contrarian";
  return "Custom";
}

export function rulesSummary(policy: GuardrailPolicy): string {
  return `${policy.minWinRatePct}% win rate · ${policy.minSampleSize} scored sample · ${
    policy.maxEntryDriftPct
  }% drift limit · ${policy.blockExitLiquidityTraps ? "crowded side blocked" : "crowding filter off"}`;
}

export { policyForPreset };
