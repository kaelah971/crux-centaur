// Small toast store used for confirmations ("Saved to My theses", "Your universe: …").

import { useSyncExternalStore } from "react";

export interface ToastItem {
  id: number;
  message: string;
  detail?: string;
  tone: "default" | "ok" | "warn";
}

let items: ToastItem[] = [];
let nextId = 1;
const listeners = new Set<() => void>();
const timers = new Map<number, ReturnType<typeof setTimeout>>();

function emit() {
  listeners.forEach((l) => l());
}

export function dismissToast(id: number): void {
  items = items.filter((t) => t.id !== id);
  const timer = timers.get(id);
  if (timer) {
    clearTimeout(timer);
    timers.delete(id);
  }
  emit();
}

export function showToast(message: string, options: { detail?: string; tone?: ToastItem["tone"]; durationMs?: number } = {}): number {
  const id = nextId++;
  const item: ToastItem = {
    id,
    message,
    detail: options.detail,
    tone: options.tone ?? "default",
  };
  items = [...items.slice(-2), item];
  emit();
  const timer = setTimeout(() => dismissToast(id), options.durationMs ?? 3600);
  timers.set(id, timer);
  return id;
}

const EMPTY: ToastItem[] = [];

export function useToasts(): ToastItem[] {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => items,
    () => EMPTY,
  );
}
