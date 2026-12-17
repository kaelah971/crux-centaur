// Client-safe "trade read": turns raw Centaur signals into the plain-English numbers shown
// on a Trade Card (am I late? where is the crowd's average entry? what is the signal line?).

import { calculateEntryDriftPct, pickEntryReference } from "./crux-engine";
import { openReturnFor, primarySignalLine } from "./thesis-view";
import type { AssetSignals } from "./types";

export interface TradeRead {
  livePrice: number | null;
  avgEntry: number | null;
  driftPct: number | null;
  priceSource: string | null;
  entrySource: string | null;
  openReturnPct: number | null;
  signalLine: string | null;
  driftHeadline: string;
  driftHint: string;
  driftTone: "good" | "warn" | "ink" | "mute";
}

export function computeTradeRead(params: {
  signals: AssetSignals | null | undefined;
  side: string;
  chaseLimitPct?: number;
}): TradeRead {
  const signals: AssetSignals = params.signals ?? {};
  const direction: "LONG" | "SHORT" = params.side === "short" ? "SHORT" : "LONG";
  const ref = pickEntryReference(signals);
  const driftPct = ref
    ? calculateEntryDriftPct({
        direction,
        referencePrice: ref.averageEntry,
        currentPrice: ref.currentPrice,
      })
    : null;
  const livePrice = ref?.currentPrice ?? null;
  const avgEntry = ref?.averageEntry ?? null;
  const chaseLimit = params.chaseLimitPct ?? 8;

  let driftHeadline = "No entry reference";
  let driftHint = "No average open entry from Centaur right now.";
  let driftTone: TradeRead["driftTone"] = "mute";
  if (driftPct != null && ref) {
    const abs = Math.abs(driftPct).toFixed(1);
    if (driftPct > chaseLimit) {
      driftHeadline = `Chasing +${abs}%`;
      driftTone = "warn";
      driftHint = `Already +${abs}% past the crowd's average open entry.`;
    } else if (driftPct > 0) {
      driftHeadline = `+${abs}% past crowd entry`;
      driftTone = "ink";
      driftHint = "Right around the crowd's average open entry.";
    } else {
      driftHeadline = `${abs}% below crowd entry`;
      driftTone = "good";
      driftHint = "Crowd is underwater — you'd enter earlier than the crowd.";
    }
  }

  return {
    livePrice,
    avgEntry,
    driftPct,
    priceSource: ref ? "Centaur signal price" : null,
    entrySource: ref?.source ?? null,
    openReturnPct: openReturnFor(signals),
    signalLine: primarySignalLine({ signals }),
    driftHeadline,
    driftHint,
    driftTone,
  };
}
