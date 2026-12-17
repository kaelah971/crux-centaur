import { describe, expect, it } from "vitest";
import {
  applyKillSwitchEvaluation,
  buildWatchbookTicket,
  calculateEntryDriftPct,
  classifyMarketRegime,
  evaluateKillSwitch,
  pickEntryReference,
  pickSuggestionCandidates,
  REGIME_META,
  simulateExodus,
} from "@/lib/crux-engine";
import { DEFAULT_GUARDRAIL_POLICY, evaluatePolicyGate, policyForPreset, sanitizePolicy } from "@/lib/policy-engine";
import { computeLedgerStats } from "@/lib/ledger";
import { verifyCentaurSignature } from "@/lib/webhook-signature";
import type {
  AssetInfo,
  AssetSignals,
  GateEvidence,
  GuardrailPolicy,
  ThesisBacker,
  ThesisDetailData,
  ThesisSummary,
} from "@/lib/types";

/* ------------------------------- fixtures ------------------------------- */

const ASSET: AssetInfo = { id: 848, name: "QQQ", symbol: "QQQ", slug: "qqq" };

const THESIS: ThesisSummary = {
  id: 7237,
  assetId: 822,
  kind: "standard",
  side: "long",
  title: "NVIDIA is cheap because the market wrongly expects growth to plateau",
  statement: "Valuation is compressed relative to continued earnings growth.",
  category: "Valuation",
  horizon: "structural",
  mustBeTrue: "NVIDIA keeps delivering earnings growth above the plateau priced in.",
  wrongIf: "Quarterly reports show earnings growth stalling or guidance flattening.",
  status: "active",
  importance: 355.5,
  backerCount: 38,
  end: null,
  debate: { id: 498, crux: "Is the multiple too low for the growth ahead?", counterpartIds: [7628] },
};

function signalsWithFixture(regime: "trap" | "stealth" | "momentum" | "neutral"): AssetSignals {
  if (regime === "trap") {
    return {
      crowdFade: {
        assetId: 319,
        direction: "long",
        traderCount: 33,
        positionCount: 33,
        averageEntry: 60,
        currentPrice: 63.75,
        currentQuoteAt: "2026-12-15T18:55:00.000Z",
        openReturnPercent: 6.3,
        net: 28,
        fadeDirection: "short",
      },
      smartMoney: {
        assetId: 848,
        gap: 3.83,
        smart: { direction: "short", longs: 2, shorts: 4, net: -2, eligibleCount: 61, netPercent: -3.28, averageEntry: 664.46, currentPrice: 630.56, openReturnPercent: 5.1 },
        crowd: { direction: "long", longs: 12, shorts: 10, net: 2, eligibleCount: 366, netPercent: 0.55, averageEntry: 667.96, currentPrice: 630.56, openReturnPercent: -5.6 },
      },
    };
  }
  if (regime === "stealth") {
    return {
      earlyOpportunity: {
        assetId: 1223,
        direction: "long",
        traderCount: 2,
        positionCount: 2,
        averageEntry: 37.68,
        currentPrice: 40.17,
        openReturnPercent: 6.6,
        movementPercent: 29.47,
      },
      specialistIdea: {
        assetId: 1223,
        direction: "long",
        traderCount: 2,
        positionCount: 2,
        averageEntry: 37.68,
        currentPrice: 40.17,
        openReturnPercent: 6.6,
        specialists: [
          { traderId: 1, evaluatedCount: 10, winRatePercent: 75 },
          { traderId: 2, evaluatedCount: 8, winRatePercent: 62.5 },
        ],
      },
    };
  }
  if (regime === "momentum") {
    return {
      trending: {
        assetId: 2041,
        direction: "short",
        traderCount: 19,
        positionCount: 19,
        countBefore: 11,
        netNow: 5,
        netBefore: -6,
        delta: 11,
        openReturnPercent: -13.51,
      },
    };
  }
  return {};
}

function makeEvidence(overrides: Partial<GateEvidence> = {}): GateEvidence {
  const signals = signalsWithFixture("neutral");
  return {
    asset: { ...ASSET, id: 822, symbol: "NVDA", name: "NVIDIA" },
    regime: classifyMarketRegime({ assetId: 822, symbol: "NVDA", name: "NVIDIA", signals }),
    thesis: { ...THESIS },
    leadBacker: { traderId: 2219, traderName: "CK Capital", weight: 14.14, holding: null },
    leadPerformance: {
      window: "30D",
      winRatePercentage: 56.25,
      positionsCount: 64,
      sampledPositionsCount: 66,
      sharpeRatio: 0.8,
      medianReturnPercentage: 2.1,
    },
    entryReference: {
      averageEntry: 100,
      currentPrice: 103,
      source: "Crowd Fade avg open entry",
      asOf: "2026-12-15T18:55:00.000Z",
    },
    ...overrides,
  };
}

function makeBackers(): ThesisBacker[] {
  return [
    { traderId: 1, traderName: "A", counts: true, weight: 10, holding: { positionId: 11, direction: "long", openedAt: "2026-11-01T00:00:00Z" } },
    { traderId: 2, traderName: "B", counts: true, weight: 9, holding: { positionId: 12, direction: "long", openedAt: "2026-11-02T00:00:00Z" } },
    { traderId: 3, traderName: "C", counts: true, weight: 8, holding: { positionId: 13, direction: "long", openedAt: "2026-11-03T00:00:00Z" } },
    { traderId: 4, traderName: "D", counts: true, weight: 7, holding: null },
    { traderId: 5, traderName: "E", counts: true, weight: 6, holding: null },
  ];
}

function makeDetail(backers = makeBackers(), backerCount = 10): ThesisDetailData {
  return {
    requestedId: THESIS.id,
    thesisId: THESIS.id,
    mergedFromId: null,
    thesis: { ...THESIS, backerCount },
    backers: { items: backers, total: backerCount, returned: backers.length },
    links: { items: [], total: 0, nextCursor: null },
  };
}

function makeTicket(policy: Partial<GuardrailPolicy> = {}) {
  const evidence = makeEvidence();
  const resolved = { ...DEFAULT_GUARDRAIL_POLICY, ...policy };
  const gate = evaluatePolicyGate({ evidence, policy: resolved });
  return buildWatchbookTicket({
    id: "ticket-1",
    evidence,
    detail: makeDetail(),
    gate,
    policy: resolved,
    overrideReason: null,
    centaurRequestId: "req_test",
    sourceUrls: [],
    leadBackerProfileUrl: null,
    now: "2026-12-15T20:00:00.000Z",
  });
}

/* ------------------------------ regime tests ----------------------------- */

describe("classifyMarketRegime", () => {
  it("classifies a Crowd Fade row as EXIT_LIQUIDITY_TRAP with the crowded side as trap side", () => {
    const signals = signalsWithFixture("trap");
    const cfOnly = { crowdFade: signals.crowdFade };
    const r = classifyMarketRegime({ assetId: 319, symbol: "hype", signals: cfOnly });
    expect(r.regime).toBe("EXIT_LIQUIDITY_TRAP");
    expect(r.trapSide).toBe("long");
    expect(r.flags.crowdFade).toBe(true);
    expect(r.headline).toContain("33 traders");
    expect(r.label).toBe(REGIME_META.EXIT_LIQUIDITY_TRAP.label);
  });

  it("classifies an opposing Smart Money vs Crowd row as a trap for the crowd side", () => {
    const signals = signalsWithFixture("trap");
    const smOnly = { smartMoney: signals.smartMoney };
    const r = classifyMarketRegime({ assetId: 848, symbol: "QQQ", signals: smOnly });
    expect(r.regime).toBe("EXIT_LIQUIDITY_TRAP");
    expect(r.trapSide).toBe("long"); // crowd is long, leaders short
    expect(r.smartDirection).toBe("short");
    expect(r.crowdDirection).toBe("long");
    expect(r.flags.smartMoneyDivergence).toBe(true);
  });

  it("classifies Early Opportunities + specialist clusters as STEALTH_ALPHA", () => {
    const r = classifyMarketRegime({ assetId: 1223, symbol: "XYZ", signals: signalsWithFixture("stealth") });
    expect(r.regime).toBe("STEALTH_ALPHA");
    expect(r.flags.earlyOpportunity).toBe(true);
    expect(r.flags.specialistIdea).toBe(true);
    expect(r.trapSide).toBeNull();
  });

  it("gives a trap priority over stealth flags when both exist (HYPE-style overlap)", () => {
    const signals: AssetSignals = { ...signalsWithFixture("trap"), ...signalsWithFixture("stealth") };
    const r = classifyMarketRegime({ assetId: 319, symbol: "HYPE", signals });
    expect(r.regime).toBe("EXIT_LIQUIDITY_TRAP");
    expect(r.flags.crowdFade).toBe(true);
    expect(r.flags.specialistIdea).toBe(true);
    expect(r.trapSide).toBe("long");
  });

  it("classifies Trending as CROWDED_MOMENTUM and empty signals as NEUTRAL_DISCOVERY", () => {
    const mom = classifyMarketRegime({ assetId: 2041, symbol: "ABC", signals: signalsWithFixture("momentum") });
    expect(mom.regime).toBe("CROWDED_MOMENTUM");
    expect(mom.strength).toBe(11);
    const neutral = classifyMarketRegime({ assetId: 5, symbol: "NONE", signals: {} });
    expect(neutral.regime).toBe("NEUTRAL_DISCOVERY");
    expect(neutral.strength).toBe(0);
  });
});

describe("entry drift helpers", () => {
  it("computes chasing drift directionally for long and short", () => {
    expect(calculateEntryDriftPct({ direction: "LONG", referencePrice: 100, currentPrice: 105 })).toBe(5);
    expect(calculateEntryDriftPct({ direction: "LONG", referencePrice: 100, currentPrice: 95 })).toBe(-5);
    expect(calculateEntryDriftPct({ direction: "SHORT", referencePrice: 100, currentPrice: 94 })).toBe(6);
    expect(calculateEntryDriftPct({ direction: "SHORT", referencePrice: 100, currentPrice: 102 })).toBe(-2);
    expect(calculateEntryDriftPct({ direction: "LONG", referencePrice: null, currentPrice: 102 })).toBeNull();
  });

  it("picks the first valid signal row as the entry reference", () => {
    const ref = pickEntryReference(signalsWithFixture("trap"));
    expect(ref?.source).toBe("Crowd Fade avg open entry");
    expect(ref?.averageEntry).toBe(60);
    const smOnly = pickEntryReference({ smartMoney: signalsWithFixture("trap").smartMoney });
    expect(smOnly?.source).toBe("Leaders avg open entry");
    expect(pickEntryReference({})).toBeNull();
  });
});

/* ------------------------------ policy gate ------------------------------ */

describe("evaluatePolicyGate", () => {
  it("approves a clean live thesis that clears all guardrails", () => {
    const gate = evaluatePolicyGate({ evidence: makeEvidence(), policy: DEFAULT_GUARDRAIL_POLICY });
    expect(gate.verdict).toBe("APPROVED");
    expect(gate.blockers).toHaveLength(0);
    expect(gate.evaluations.map((e) => e.ruleId)).toEqual([
      "DIRECTIONAL_THESIS_CHECK",
      "EXIT_LIQUIDITY_TRAP_CHECK",
      "LEAD_BACKER_SAMPLE_FLOOR",
      "LEAD_BACKER_WIN_RATE_FLOOR",
      "ENTRY_DRIFT_GUARDRAIL",
      "THESIS_WRONG_IF_REQUIRED",
      "THESIS_LIVE_CHECK",
    ]);
    expect(gate.evidenceSnapshot.winRatePct).toBe(56.25);
    expect(gate.evidenceSnapshot.sampleSize).toBe(64);
    expect(gate.evidenceSnapshot.entryDriftPct).toBe(3);
  });

  it("blocks the crowded LONG side of a trap but allows a SHORT thesis on the fade side", () => {
    const signals = signalsWithFixture("trap");
    const smOnly = { smartMoney: signals.smartMoney };
    const regime = classifyMarketRegime({ assetId: 848, symbol: "QQQ", signals: smOnly });
    // Long thesis on QQQ where leaders are short and crowd is long -> blocked
    const longGate = evaluatePolicyGate({
      evidence: makeEvidence({ asset: { id: 848, name: "QQQ", symbol: "QQQ", slug: null }, regime, thesis: { ...THESIS, side: "long" } }),
      policy: policyForPreset("discipline"),
    });
    expect(longGate.verdict).toBe("BLOCKED");
    expect(longGate.blockers.map((b) => b.ruleId)).toContain("EXIT_LIQUIDITY_TRAP_CHECK");
    // Short thesis on the same asset is on the leader/fade side -> trap rule passes
    const shortGate = evaluatePolicyGate({
      evidence: makeEvidence({ asset: { id: 848, name: "QQQ", symbol: "QQQ", slug: null }, regime, thesis: { ...THESIS, side: "short", wrongIf: "Price closes above 700" } }),
      policy: policyForPreset("discipline"),
    });
    expect(shortGate.verdict).toBe("APPROVED");
  });

  it("blocks a trap when the filter is on and allows it when the Contrarian filter is off", () => {
    const signals = signalsWithFixture("trap");
    const cfOnly = { crowdFade: signals.crowdFade };
    const regime = classifyMarketRegime({ assetId: 319, symbol: "HYPE", signals: cfOnly });
    const evidence = makeEvidence({ asset: { id: 319, name: "Hyperliquid", symbol: "HYPE", slug: null }, regime, thesis: { ...THESIS, side: "long" } });
    const blocked = evaluatePolicyGate({ evidence, policy: policyForPreset("discipline") });
    expect(blocked.verdict).toBe("BLOCKED");
    expect(blocked.blockers.map((b) => b.ruleId)).toContain("EXIT_LIQUIDITY_TRAP_CHECK");
    const allowed = evaluatePolicyGate({ evidence, policy: policyForPreset("contrarian") });
    expect(allowed.verdict).toBe("APPROVED");
  });

  it("blocks below-floor sample sizes and low win rates with explicit denominators", () => {
    const lowSample = evaluatePolicyGate({
      evidence: makeEvidence({ leadPerformance: { window: "30D", winRatePercentage: 80, positionsCount: 6, sampledPositionsCount: 6, sharpeRatio: 1.2, medianReturnPercentage: 4 } }),
      policy: policyForPreset("discipline"),
    });
    expect(lowSample.verdict).toBe("BLOCKED");
    expect(lowSample.blockers.map((b) => b.ruleId)).toEqual(["LEAD_BACKER_SAMPLE_FLOOR"]);

    const lowWin = evaluatePolicyGate({
      evidence: makeEvidence({ leadPerformance: { window: "30D", winRatePercentage: 38.5, positionsCount: 120, sampledPositionsCount: 123, sharpeRatio: 0.1, medianReturnPercentage: -1 } }),
      policy: policyForPreset("discipline"),
    });
    expect(lowWin.verdict).toBe("BLOCKED");
    expect(lowWin.blockers.map((b) => b.ruleId)).toEqual(["LEAD_BACKER_WIN_RATE_FLOOR"]);
    expect(lowWin.evaluations.find((e) => e.ruleId === "LEAD_BACKER_WIN_RATE_FLOOR")?.actualDisplay).toContain("120 scored 30D positions");

    const unverified = evaluatePolicyGate({ evidence: makeEvidence({ leadPerformance: null }), policy: policyForPreset("discipline") });
    expect(unverified.verdict).toBe("BLOCKED");
    expect(unverified.blockers.map((b) => b.ruleId)).toEqual(["LEAD_BACKER_SAMPLE_FLOOR", "LEAD_BACKER_WIN_RATE_FLOOR"]);
  });

  it("blocks excessive entry drift, missing wrong-if, ended/stale theses and technical summaries", () => {
    const drift = evaluatePolicyGate({
      evidence: makeEvidence({ entryReference: { averageEntry: 100, currentPrice: 112, source: "test", asOf: null } }),
      policy: policyForPreset("discipline"),
    });
    expect(drift.verdict).toBe("BLOCKED");
    expect(drift.blockers.map((b) => b.ruleId)).toEqual(["ENTRY_DRIFT_GUARDRAIL"]);

    const noWrongIf = evaluatePolicyGate({ evidence: makeEvidence({ thesis: { ...THESIS, wrongIf: "  " } }), policy: policyForPreset("discipline") });
    expect(noWrongIf.verdict).toBe("BLOCKED");
    expect(noWrongIf.blockers.map((b) => b.ruleId)).toEqual(["THESIS_WRONG_IF_REQUIRED"]);

    const ended = evaluatePolicyGate({
      evidence: makeEvidence({ thesis: { ...THESIS, status: "invalidated", end: { reason: "invalidated", at: "2026-12-15T06:00:00Z" } } }),
      policy: policyForPreset("discipline"),
    });
    expect(ended.verdict).toBe("BLOCKED");
    expect(ended.blockers.map((b) => b.ruleId)).toEqual(["THESIS_LIVE_CHECK"]);

    const stale = evaluatePolicyGate({ evidence: makeEvidence({ thesis: { ...THESIS, status: "stale" } }), policy: policyForPreset("discipline") });
    expect(stale.verdict).toBe("BLOCKED");

    const technical = evaluatePolicyGate({ evidence: makeEvidence({ thesis: { ...THESIS, kind: "technical", side: "both", wrongIf: null } }), policy: policyForPreset("discipline") });
    expect(technical.verdict).toBe("BLOCKED");
    expect(technical.blockers.map((b) => b.ruleId)).toContain("DIRECTIONAL_THESIS_CHECK");
  });

  it("passes the drift check when no price reference exists, and enforces optional Sharpe floor", () => {
    const noRef = evaluatePolicyGate({ evidence: makeEvidence({ entryReference: null }), policy: policyForPreset("discipline") });
    expect(noRef.verdict).toBe("APPROVED");
    expect(noRef.evidenceSnapshot.entryDriftPct).toBeNull();

    const sharpe = evaluatePolicyGate({
      evidence: makeEvidence({ leadPerformance: { window: "30D", winRatePercentage: 60, positionsCount: 50, sampledPositionsCount: 50, sharpeRatio: 0.2, medianReturnPercentage: 1 } }),
      policy: { ...DEFAULT_GUARDRAIL_POLICY, minSharpeRatio: 0.5 },
    });
    expect(sharpe.verdict).toBe("BLOCKED");
    expect(sharpe.blockers.map((b) => b.ruleId)).toEqual(["LEAD_BACKER_SHARPE_FLOOR"]);
  });

  it("sanitizes untrusted policy input", () => {
    const p = sanitizePolicy({ minWinRatePct: 999, minSampleSize: -4, maxEntryDriftPct: "abc", blockExitLiquidityTraps: "yes", minSharpeRatio: null, maxBackerAttritionPct: 0 });
    expect(p.minWinRatePct).toBe(100);
    expect(p.minSampleSize).toBe(0);
    expect(p.maxEntryDriftPct).toBe(DEFAULT_GUARDRAIL_POLICY.maxEntryDriftPct);
    expect(p.blockExitLiquidityTraps).toBe(DEFAULT_GUARDRAIL_POLICY.blockExitLiquidityTraps);
    expect(p.minSharpeRatio).toBeNull();
    expect(p.maxBackerAttritionPct).toBe(5);
  });
});

/* ------------------------------ kill switch ------------------------------ */

describe("watchbook ticket + evaluateKillSwitch", () => {
  it("snapshots backer counts and holding-backed backers at lock (real holding semantics)", () => {
    const ticket = makeTicket();
    expect(ticket.status).toBe("ARMED");
    expect(ticket.initialBackerCount).toBe(10);
    expect(ticket.initialHoldingCount).toBe(3);
    expect(ticket.initialHoldingBackerIds).toEqual([1, 2, 3]);
    expect(ticket.triggeredReasons).toEqual([]);
    expect(ticket.gateVerdictAtCreation).toBe("APPROVED");
    expect(ticket.maxBackerAttritionPct).toBe(40);
  });

  it("stays ARMED when live state matches the snapshot", () => {
    const ticket = makeTicket();
    const e = evaluateKillSwitch({
      ticket,
      live: { thesis: { thesisId: THESIS.id, status: "active", importance: 350, backerCount: 10, end: null }, backers: makeBackers(), smartDirection: null },
    });
    expect(e.nextStatus).toBe("ARMED");
    expect(e.shouldFireAlert).toBe(false);
    expect(e.backerAttritionPct).toBe(0);
    expect(e.holdingAttritionPct).toBe(0);
  });

  it("triggers when the thesis ends (invalidated) even if backers remain", () => {
    const ticket = makeTicket();
    const e = evaluateKillSwitch({
      ticket,
      live: { thesis: { thesisId: THESIS.id, status: "invalidated", importance: 0, backerCount: 10, end: { reason: "invalidated", at: "2026-12-15T06:00:00Z" } }, backers: makeBackers(), smartDirection: null },
    });
    expect(e.nextStatus).toBe("KILL_SWITCH_TRIGGERED");
    expect(e.shouldFireAlert).toBe(true);
    expect(e.triggeredReasons.join(" ")).toContain("THESIS ENDED (invalidated)");
  });

  it("warns on a small backer drop and triggers on backer attrition at/above the threshold", () => {
    const ticket = makeTicket(); // 10 backers, 40% threshold
    const warn = evaluateKillSwitch({
      ticket,
      live: { thesis: { thesisId: THESIS.id, status: "active", importance: 300, backerCount: 8, end: null }, backers: makeBackers(), smartDirection: null },
    });
    expect(warn.nextStatus).toBe("WARNING");
    expect(warn.backerAttritionPct).toBe(20);
    expect(warn.triggeredReasons).toEqual([]);

    const fire = evaluateKillSwitch({
      ticket,
      live: { thesis: { thesisId: THESIS.id, status: "active", importance: 300, backerCount: 6, end: null }, backers: makeBackers(), smartDirection: null },
    });
    expect(fire.nextStatus).toBe("KILL_SWITCH_TRIGGERED");
    expect(fire.backerAttritionPct).toBe(40);
    expect(fire.triggeredReasons.join(" ")).toContain("Backer attrition");
  });

  it("triggers when holding-backed backers exit even if voices keep the backer count flat", () => {
    const ticket = makeTicket();
    const remaining: ThesisBacker[] = [
      { traderId: 3, traderName: "C", counts: true, weight: 8, holding: { positionId: 13, direction: "long", openedAt: "2026-11-03T00:00:00Z" } },
      { traderId: 4, traderName: "D", counts: true, weight: 7, holding: null },
      { traderId: 5, traderName: "E", counts: true, weight: 6, holding: null },
      { traderId: 6, traderName: "F", counts: true, weight: 5, holding: null },
    ];
    const e = evaluateKillSwitch({
      ticket,
      live: { thesis: { thesisId: THESIS.id, status: "active", importance: 300, backerCount: 10, end: null }, backers: remaining, smartDirection: null },
    });
    expect(e.nextStatus).toBe("KILL_SWITCH_TRIGGERED");
    expect(e.holdingAttritionPct).toBeCloseTo(66.7, 1);
    expect(e.triggeredReasons.join(" ")).toContain("Holding backers exited");
  });

  it("fires on a Smart Money reversal only when leaders were not already opposite at lock", () => {
    const ticket = makeTicket(); // initialSmartDirection null
    const flipped = evaluateKillSwitch({
      ticket,
      live: { thesis: { thesisId: THESIS.id, status: "active", importance: 300, backerCount: 10, end: null }, backers: makeBackers(), smartDirection: "short" },
    });
    expect(flipped.nextStatus).toBe("KILL_SWITCH_TRIGGERED");
    expect(flipped.triggeredReasons.join(" ")).toContain("Leadership reversal");

    // A ticket armed via override against leaders (initial short) must not fire every sync.
    const overrideTicket = { ...ticket, initialSmartDirection: "short", liveSmartDirection: "short" };
    const still = evaluateKillSwitch({
      ticket: overrideTicket,
      live: { thesis: { thesisId: THESIS.id, status: "active", importance: 300, backerCount: 10, end: null }, backers: makeBackers(), smartDirection: "short" },
    });
    expect(still.nextStatus).toBe("ARMED");
  });

  it("handles manual wrong-if confirmation, missing thesis, stale status, already-triggered and closed tickets", () => {
    const ticket = makeTicket();
    const liveHealthy = { thesis: { thesisId: THESIS.id, status: "active", importance: 300, backerCount: 10, end: null }, backers: makeBackers(), smartDirection: null };

    const manual = evaluateKillSwitch({ ticket, live: { ...liveHealthy, manualWrongIf: true } });
    expect(manual.nextStatus).toBe("KILL_SWITCH_TRIGGERED");
    expect(manual.triggeredReasons.join(" ")).toContain("INVALIDATION CONFIRMED BY USER");

    const missing = evaluateKillSwitch({ ticket, live: { thesis: null, backers: null, smartDirection: null } });
    expect(missing.nextStatus).toBe("WARNING");

    const stale = evaluateKillSwitch({ ticket, live: { ...liveHealthy, thesis: { ...liveHealthy.thesis, status: "stale" } } });
    expect(stale.nextStatus).toBe("WARNING");
    expect(stale.warnings.join(" ")).toContain("STALE");

    const triggered = { ...ticket, status: "KILL_SWITCH_TRIGGERED" as const, triggeredReasons: ["OLD REASON"] };
    const again = evaluateKillSwitch({ ticket: triggered, live: liveHealthy });
    expect(again.nextStatus).toBe("KILL_SWITCH_TRIGGERED");
    expect(again.shouldFireAlert).toBe(false);
    expect(again.triggeredReasons).toContain("OLD REASON");

    const closed = evaluateKillSwitch({ ticket: { ...ticket, status: "CLOSED" }, live: { ...liveHealthy, manualWrongIf: true } });
    expect(closed.nextStatus).toBe("CLOSED");
    expect(closed.shouldFireAlert).toBe(false);
  });

  it("applies evaluations to tickets and stress-tests a deterministic simulated exodus", () => {
    const ticket = makeTicket();
    const simulated = simulateExodus({ ticket, now: "2026-12-15T21:00:00.000Z" });
    expect(simulated.exitCount).toBe(2); // ceil(45% of 3 holdings)
    expect(simulated.evaluation.nextStatus).toBe("KILL_SWITCH_TRIGGERED");
    expect(simulated.evaluation.triggeredReasons.join(" ")).toContain("Holding backers exited");
    expect(ticket.status).toBe("ARMED"); // pure: input ticket untouched

    const applied = applyKillSwitchEvaluation(ticket, simulated.evaluation, { currentHoldingBackerIds: [3] });
    expect(applied.status).toBe("KILL_SWITCH_TRIGGERED");
    expect(applied.currentHoldingCount).toBe(1);
    expect(applied.triggeredReasons.length).toBeGreaterThan(0);
  });

  it("computes ledger stats from tickets and entries", () => {
    const stats = computeLedgerStats({
      tickets: [{ ...makeTicket(), status: "ARMED" }, { ...makeTicket(), id: "t2", status: "CLOSED" }],
      ledger: [
        { actionType: "TRAP_BLOCKED" } as never,
        { actionType: "TICKET_APPROVED" } as never,
        { actionType: "CONTRARIAN_OVERRIDE" } as never,
        { actionType: "KILL_SWITCH_FIRED" } as never,
        { actionType: "TICKET_CLOSED" } as never,
      ],
    });
    expect(stats).toEqual({
      trapsBlocked: 1,
      ticketsArmed: 2,
      overrides: 1,
      killSwitchesFired: 1,
      ticketsClosed: 1,
      activeTickets: 1,
      triggeredTickets: 0,
    });
  });
});

/* ------------------------- rule-aware suggestions ------------------------ */

describe("pickSuggestionCandidates (Matched to your rules pre-filter)", () => {
  const trapSignals: AssetSignals = { crowdFade: signalsWithFixture("trap").crowdFade };
  const trapRegime = classifyMarketRegime({ assetId: 319, symbol: "HYPE", signals: trapSignals });
  const neutralRegime = classifyMarketRegime({ assetId: 921, symbol: "COHR", signals: {} });
  const items = [
    { assetId: 319, regime: trapRegime }, // crowd crowded long -> trap side long
    { assetId: 921, regime: neutralRegime },
    { assetId: 930, regime: neutralRegime },
    { assetId: 931, regime: neutralRegime },
    { assetId: 932, regime: neutralRegime },
  ];
  const mk = (id: number, assetId: number, overrides: Partial<ThesisSummary> = {}): ThesisSummary => ({
    ...THESIS,
    id,
    assetId,
    ...overrides,
  });
  const theses: ThesisSummary[] = [
    mk(1, 319, { side: "long", title: "Crowded long on the trap side" }),
    mk(2, 319, { side: "short", title: "Fade thesis on the same asset" }),
    mk(3, 921, { side: "long", title: "Neutral asset live thesis" }),
    mk(4, 930, { side: "long", wrongIf: "  " }), // missing wrong-if
    mk(5, 931, { side: "long", status: "invalidated", end: { reason: "invalidated" } }), // ended
    mk(6, 932, { kind: "technical", side: "both" }), // not a directional standard thesis
    mk(7, 932, { side: "stale" as never }), // unknown side
  ];

  it("skips the crowded side of a trap and invalid theses under Discipline", () => {
    const out = pickSuggestionCandidates({ theses, items, policy: policyForPreset("discipline") });
    expect(out.map((c) => c.thesisId)).toEqual([2, 3]);
    expect(out[0].assetId).toBe(319); // fade side is allowed
  });

  it("includes trap-side theses under Contrarian (trap filter off) and keeps one per asset", () => {
    const out = pickSuggestionCandidates({ theses, items, policy: policyForPreset("contrarian") });
    expect(out.map((c) => c.thesisId)).toEqual([1, 3]);
  });

  it("honours the candidate cap and skips ended theses only when the live rule is on", () => {
    const capped = pickSuggestionCandidates({
      theses: [mk(10, 921), mk(11, 930), mk(12, 931), mk(13, 932)],
      items,
      policy: policyForPreset("discipline"),
      maxCandidates: 2,
    });
    expect(capped.map((c) => c.thesisId)).toEqual([10, 11]);

    const ended = pickSuggestionCandidates({
      theses: [mk(20, 931, { status: "invalidated", end: { reason: "invalidated" } })],
      items,
      policy: { ...policyForPreset("discipline"), requireLiveThesis: false },
    });
    expect(ended.map((c) => c.thesisId)).toEqual([20]);
  });
});

/* --------------------------- webhook signatures -------------------------- */

describe("verifyCentaurSignature", () => {
  // Test vectors published in Centaur's webhook documentation.
  const rawBody = '{"id":"01a0e77a-0a10-79f4-94ae-460be7c2ff7f","type":"trade_event.created"}';
  const prevSecret = "whsec_AAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8";
  const newSecret = "whsec_ICEiIyQlJicoKSorLC0uLzAxMjM0NTY3ODk6Ozw9Pj8";
  const prevSig = "9ddbc989941745c3b41bf8003a840bed37c2a755e9a9af58f14eef7b6140e11e";
  const newSig = "9d900da8b33831c814b94d20ac9baa0f1b532b0dbf7ebfb33b72b250a203c95a";
  const now = 1759658400 * 1000;

  it("accepts the documented test vectors for either secret", () => {
    expect(verifyCentaurSignature({ header: `t=1759658400,v1=${prevSig}`, rawBody, secrets: [prevSecret], now })).toBe(true);
    expect(verifyCentaurSignature({ header: `t=1759658400,v1=${newSig}`, rawBody, secrets: [newSecret], now })).toBe(true);
    expect(verifyCentaurSignature({ header: `t=1759658400,v1=${prevSig},v1=${newSig}`, rawBody, secrets: [prevSecret, newSecret], now })).toBe(true);
  });

  it("rejects a modified body, wrong secret, stale timestamp and missing header", () => {
    expect(verifyCentaurSignature({ header: `t=1759658400,v1=${prevSig}`, rawBody: rawBody + " ", secrets: [prevSecret], now })).toBe(false);
    expect(verifyCentaurSignature({ header: `t=1759658400,v1=${prevSig}`, rawBody, secrets: [newSecret], now })).toBe(false);
    expect(verifyCentaurSignature({ header: `t=1759658400,v1=${prevSig}`, rawBody, secrets: [prevSecret], now: now + 301_000 })).toBe(false);
    expect(verifyCentaurSignature({ header: null, rawBody, secrets: [prevSecret], now })).toBe(false);
    expect(verifyCentaurSignature({ header: `t=1759658400,v1=${prevSig}`, rawBody, secrets: [], now })).toBe(false);
  });
});
