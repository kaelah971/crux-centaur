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
  let driftHint =
    "Centaur has no average open entry for this asset right now, so chase cannot be measured.";
  let driftTone: TradeRead["driftTone"] = "mute";
  if (driftPct != null && ref) {
    const abs = Math.abs(driftPct).toFixed(1);
    if (driftPct > chaseLimit) {
      driftHeadline = `Chasing +${abs}%`;
      driftTone = "warn";
      driftHint = `Price is already +${abs}% past the crowd's average open entry in the ${direction.toLowerCase()} direction (${ref.source}).`;
    } else if (driftPct > 0) {
      driftHeadline = `+${abs}% past crowd entry`;
      driftTone = "ink";
      driftHint = `Still close to the crowd's average open entry (${ref.source}).`;
    } else {
      driftHeadline = `${abs}% below crowd entry`;
      driftTone = "good";
      driftHint = `The crowd is underwater on average — entering here is earlier than the crowd (${ref.source}).`;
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
