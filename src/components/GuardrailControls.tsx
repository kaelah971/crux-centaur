"use client";

import type { CSSProperties } from "react";
import { SlidersHorizontal } from "lucide-react";
import type { GuardrailPolicy } from "@/lib/types";
import { GUARDRAIL_PRESETS, type PolicyPresetId } from "@/lib/policy-engine";
import { MonoLabel, cx } from "./ui";

interface GuardrailControlsProps {
  policy: GuardrailPolicy;
  presetId: PolicyPresetId | "custom";
  onChange: (next: GuardrailPolicy, preset: PolicyPresetId | "custom") => void;
  disabled?: boolean;
}

function RangeRow({
  label,
  value,
  display,
  min,
  max,
  step,
  disabled,
  onChange,
}: {
  label: string;
  value: number;
  display: string;
  min: number;
  max: number;
  step: number;
  disabled?: boolean;
  onChange: (value: number) => void;
}) {
  const fill = Math.max(0, Math.min(100, ((value - min) / (max - min)) * 100));
  return (
    <label className="block select-none">
      <span className="flex items-baseline justify-between gap-2">
        <span className="text-[11.5px] text-dim">{label}</span>
        <span className="font-mono text-[11px] font-semibold text-fg">{display}</span>
      </span>
      <input
        type="range"
        className="crux-range mt-2.5"
        style={{ "--fill": `${fill}%` } as CSSProperties}
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(Number(e.target.value))}
        aria-label={label}
      />
    </label>
  );
}

function Toggle({
  label,
  hint,
  checked,
  disabled,
  onChange,
}: {
  label: string;
  hint: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cx(
        "flex w-full items-center justify-between gap-3 rounded-lg border px-2.5 py-2 text-left transition",
        checked ? "border-line2 bg-white/[0.035]" : "border-line bg-transparent hover:border-line2",
        disabled && "cursor-not-allowed opacity-50",
      )}
    >
      <span className="min-w-0">
        <span className="block text-[12px] font-medium text-fg">{label}</span>
        <span className="mt-0.5 block text-[10.5px] leading-snug text-mute">{hint}</span>
      </span>
      <span
        className={cx(
          "relative h-4 w-7 shrink-0 rounded-full transition",
          checked ? "bg-brand" : "bg-white/10",
        )}
      >
        <span
          className={cx(
            "absolute top-0.5 h-3 w-3 rounded-full transition-all",
            checked ? "left-3.5 bg-[#0a0d12]" : "left-0.5 bg-mute",
          )}
        />
      </span>
    </button>
  );
}

export function GuardrailControls({
  policy,
  presetId,
  onChange,
  disabled = false,
}: GuardrailControlsProps) {
  const activePreset = GUARDRAIL_PRESETS.find((p) => p.id === presetId) ?? null;
  const update = (patch: Partial<GuardrailPolicy>) => onChange({ ...policy, ...patch }, "custom");

  return (
    <section className="rounded-xl border border-line bg-panel2/50 p-3.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <SlidersHorizontal className="h-3.5 w-3.5 text-brand" />
          <MonoLabel>Your guardrails</MonoLabel>
        </div>
        <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-mute">
          Deterministic · server re-checked
        </span>
      </div>

      <div className="mt-3 grid grid-cols-3 gap-1.5">
        {GUARDRAIL_PRESETS.map((preset) => {
          const active = preset.id === presetId;
          return (
            <button
              key={preset.id}
              type="button"
              disabled={disabled}
              onClick={() => onChange({ ...preset.policy }, preset.id)}
              className={cx(
                "rounded-full border px-3 py-2 text-[12.5px] font-medium transition active:scale-[0.97]",
                active
                  ? "border-brand/50 bg-brand/[0.09] text-brand"
                  : "border-line bg-transparent text-dim hover:border-line2 hover:text-fg",
                disabled && "cursor-not-allowed opacity-50",
              )}
            >
              {preset.label}
            </button>
          );
        })}
      </div>
      <p className="mt-2 min-h-[30px] text-[11px] leading-snug text-mute">
        {activePreset
          ? activePreset.tagline
          : "Custom thresholds — edits apply instantly. The server re-evaluates before any ticket is armed."}
      </p>

      <div className="mt-1 grid grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-2">
        <RangeRow
          label="Min 30D win rate"
          value={policy.minWinRatePct}
          display={`${policy.minWinRatePct}%`}
          min={20}
          max={80}
          step={1}
          disabled={disabled}
          onChange={(v) => update({ minWinRatePct: v })}
        />
        <RangeRow
          label="Min scored 30D sample"
          value={policy.minSampleSize}
          display={`${policy.minSampleSize} pos`}
          min={0}
          max={200}
          step={5}
          disabled={disabled}
          onChange={(v) => update({ minSampleSize: v })}
        />
        <RangeRow
          label="Max entry drift (chase)"
          value={policy.maxEntryDriftPct}
          display={`+${policy.maxEntryDriftPct}%`}
          min={0}
          max={40}
          step={0.5}
          disabled={disabled}
          onChange={(v) => update({ maxEntryDriftPct: v })}
        />
        <RangeRow
          label="Kill-switch: backer attrition"
          value={policy.maxBackerAttritionPct}
          display={`${policy.maxBackerAttritionPct}%`}
          min={10}
          max={80}
          step={5}
          disabled={disabled}
          onChange={(v) => update({ maxBackerAttritionPct: v })}
        />
      </div>

      <div className="mt-3.5 grid gap-1.5">
        <Toggle
          label="Block crowded-side traps"
          hint="Rejects the crowded side of a Crowd Fade or Smart Money divergence."
          checked={policy.blockExitLiquidityTraps}
          disabled={disabled}
          onChange={(v) => update({ blockExitLiquidityTraps: v })}
        />
        <Toggle
          label="Require explicit wrong-if"
          hint="No structured invalidation rule, no kill-switch."
          checked={policy.requireWrongIfTrigger}
          disabled={disabled}
          onChange={(v) => update({ requireWrongIfTrigger: v })}
        />
        <Toggle
          label="Require live thesis"
          hint="Only active or emerging theses can be armed."
          checked={policy.requireLiveThesis}
          disabled={disabled}
          onChange={(v) => update({ requireLiveThesis: v })}
        />
      </div>
    </section>
  );
}
