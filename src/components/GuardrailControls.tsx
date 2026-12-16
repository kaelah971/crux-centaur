"use client";

import type { CSSProperties } from "react";
import { ChevronDown } from "lucide-react";
import type { GuardrailPolicy } from "@/lib/types";
import { GUARDRAIL_PRESETS, type PolicyPresetId } from "@/lib/policy-engine";
import { cx } from "./ui";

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
        <span className="text-[12.5px] text-[#5e5b71]">{label}</span>
        <span className="font-display text-[13px] font-bold text-fg">{display}</span>
      </span>
      <input
        type="range"
        className="crux-range mt-3"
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
        "flex w-full items-center justify-between gap-4 py-3 text-left transition",
        disabled && "cursor-not-allowed opacity-50",
      )}
    >
      <span className="min-w-0">
        <span className="block text-[13.5px] font-medium text-fg">{label}</span>
        <span className="mt-0.5 block text-[11.5px] leading-snug text-mute">{hint}</span>
      </span>
      <span
        className={cx(
          "relative h-[28px] w-[46px] shrink-0 rounded-full transition-colors duration-200",
          checked ? "bg-[#5b48f5]" : "bg-[#e6e3f0]",
        )}
      >
        <span
          className={cx(
            "absolute top-[2px] h-[24px] w-[24px] rounded-full bg-white shadow-[0_2px_5px_rgba(23,21,31,0.22)] transition-all duration-200",
            checked ? "left-[20px]" : "left-[2px]",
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
    <div>
      {/* iOS-style segmented preset control */}
      <div className="flex rounded-full bg-[#efedf6] p-1">
        {GUARDRAIL_PRESETS.map((preset) => {
          const active = preset.id === presetId;
          return (
            <button
              key={preset.id}
              type="button"
              disabled={disabled}
              onClick={() => onChange({ ...preset.policy }, preset.id)}
              className={cx(
                "flex-1 rounded-full px-2 py-2 text-[12.5px] transition active:scale-[0.98]",
                active
                  ? "bg-white font-semibold text-fg shadow-[0_2px_8px_rgba(23,21,31,0.1)]"
                  : "font-medium text-[#6f6c84] hover:text-fg",
                disabled && "cursor-not-allowed opacity-60",
              )}
            >
              {preset.label}
            </button>
          );
        })}
      </div>
      <p className="mt-2.5 px-1 text-[12px] leading-relaxed text-mute">
        {activePreset
          ? activePreset.tagline
          : "Custom thresholds — saved automatically on this device and applied instantly. The server re-evaluates before any ticket is armed."}
      </p>

      <details className="group mt-4 rounded-[18px] bg-[#f7f6fb] px-3.5">
        <summary className="flex cursor-pointer items-center justify-between gap-2 py-3 text-[12.5px] font-semibold text-[#4f3ef0]">
          Fine-tune thresholds &amp; toggles
          <ChevronDown className="h-4 w-4 text-mute transition group-open:rotate-180" />
        </summary>
        <div className="grid grid-cols-1 gap-x-6 gap-y-5 pb-1 pt-2 sm:grid-cols-2">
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

        <div className="mt-5 divide-y divide-line border-t border-line">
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
        <div className="pb-4" />
      </details>
    </div>
  );
}
