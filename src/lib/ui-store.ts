// Tiny external store for global overlays (new-thesis sheet, X connect sheet, toasts).
// Keeps overlays mounted once in the app shell so any page can open them.

import { useSyncExternalStore } from "react";

/* ------------------------------ new thesis ------------------------------- */

interface NewThesisState {
  open: boolean;
  initialText: string;
  nonce: number;
}

const NEW_DEFAULT: NewThesisState = { open: false, initialText: "", nonce: 0 };
let newState = NEW_DEFAULT;
const newListeners = new Set<() => void>();

function emitNew() {
  newListeners.forEach((l) => l());
}

export function openNewThesis(initialText = ""): void {
  newState = { open: true, initialText, nonce: newState.nonce + 1 };
  emitNew();
}

export function closeNewThesis(): void {
  newState = { ...newState, open: false };
  emitNew();
}

export function useNewThesis(): NewThesisState {
  return useSyncExternalStore(
    (cb) => {
      newListeners.add(cb);
      return () => newListeners.delete(cb);
    },
    () => newState,
    () => NEW_DEFAULT,
  );
}

/* ------------------------------- X connect ------------------------------- */

interface XConnectState {
  open: boolean;
  reason: "profile" | "checklist" | "watchlist" | "onboarding";
  initialHandle: string;
}

const X_DEFAULT: XConnectState = { open: false, reason: "profile", initialHandle: "" };
let xState = X_DEFAULT;
const xListeners = new Set<() => void>();

function emitX() {
  xListeners.forEach((l) => l());
}

export function openXConnect(
  reason: XConnectState["reason"] = "profile",
  initialHandle = "",
): void {
  xState = { open: true, reason, initialHandle };
  emitX();
}

export function closeXConnect(): void {
  xState = { open: false, reason: xState.reason, initialHandle: "" };
  emitX();
}

export function useXConnect(): XConnectState {
  return useSyncExternalStore(
    (cb) => {
      xListeners.add(cb);
      return () => xListeners.delete(cb);
    },
    () => xState,
    () => X_DEFAULT,
  );
}

/* -------------------------------- alerts ---------------------------------- */

const alertsListeners = new Set<() => void>();
let alertsOpen = false;

export function openAlerts(): void {
  alertsOpen = true;
  alertsListeners.forEach((l) => l());
}

export function closeAlerts(): void {
  alertsOpen = false;
  alertsListeners.forEach((l) => l());
}

export function useAlertsSheet(): boolean {
  return useSyncExternalStore(
    (cb) => {
      alertsListeners.add(cb);
      return () => alertsListeners.delete(cb);
    },
    () => alertsOpen,
    () => false,
  );
}
