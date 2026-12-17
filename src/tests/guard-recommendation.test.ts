import { describe, expect, it } from "vitest";
import { matchThesesToBelief } from "@/lib/belief-engine";
import { beliefDocsFromRadar, beliefMatchesFromResult, cleanBeliefList } from "@/lib/belief-view";
import {
  buildGuardRecommendation,
  guardNote,
  normalizeBeliefText,
} from "@/lib/guard-belief";
import {
  buildTraderCatalog,
  FEATURED_HANDLES,
  searchTraders,
  type RawDirectoryTrader,
  type RawTraderRanking,
} from "@/lib/trader-catalog";
import type { RadarData } from "@/lib/types";

describe("Guard belief → recommended trade helpers", () => {
  it("normalizes belief text and enforces the 3–400 character window", () => {
    expect(normalizeBeliefText("  AI   capex keeps running hot  ")).toEqual({
      ok: true,
      belief: "AI capex keeps running hot",
    });
    const short = normalizeBeliefText(" ai ");
    expect(short.ok).toBe(false);
    if (!short.ok) expect(short.code).toBe("BELIEF_TOO_SHORT");
    const long = normalizeBeliefText("x".repeat(401));
    expect(long.ok).toBe(false);
    if (!long.ok) expect(long.code).toBe("BELIEF_TOO_LONG");
  });

  it("builds a recommended trade with TAKE/SKIP action, invalidation rule and blocker ids", () => {
    const approved = buildGuardRecommendation({
      side: "long",
      symbol: "AIX",
      name: "AI Compute Corp",
      assetId: 1,
      thesisId: 1001,
      title: "AI capex keeps demand rising",
      statement: "Hyperscaler spending keeps GPU demand ahead of supply.",
      invalidationRule: "Hyperscalers cut capex guidance.",
      verdict: "APPROVED",
      preset: "discipline",
      passedCount: 8,
      totalRules: 8,
      blockers: [],
    });
    expect(approved).toMatchObject({
      side: "LONG",
      symbol: "AIX",
      action: "TAKE",
      verdict: "APPROVED",
      invalidationRule: "Hyperscalers cut capex guidance.",
      why: "Hyperscaler spending keeps GPU demand ahead of supply.",
      blockers: [],
    });

    const blocked = buildGuardRecommendation({
      side: "short",
      symbol: "BTC",
      name: "Bitcoin",
      assetId: 2,
      thesisId: 1002,
      title: "Leverage washout is over",
      statement: "",
      invalidationRule: null,
      verdict: "BLOCKED",
      preset: "explorer",
      passedCount: 5,
      totalRules: 7,
      blockers: [{ ruleId: "ENTRY_DRIFT_GUARDRAIL" }, { ruleId: "THESIS_LIVE_CHECK" }],
    });
    expect(blocked).toMatchObject({
      side: "SHORT",
      action: "SKIP",
      why: "Leverage washout is over",
      invalidationRule: null,
      blockers: ["ENTRY_DRIFT_GUARDRAIL", "THESIS_LIVE_CHECK"],
    });
  });

  it("writes concise notes for both belief and trade-check modes", () => {
    const base = {
      preset: "discipline",
      symbol: "AIX",
      side: "LONG",
      title: "AI capex keeps demand rising",
      passedCount: 8,
      totalRules: 8,
      invalidationRule: "Hyperscalers cut capex guidance.",
      blockerIds: [],
    };
    const approved = guardNote({ ...base, mode: "belief", allowed: true });
    expect(approved).toContain("Recommended trade: LONG AIX");
    expect(approved).toContain("APPROVED under discipline rules (8/8 checks passed)");
    expect(approved).toContain("Invalidation rule: Hyperscalers cut capex guidance.");

    const blocked = guardNote({
      ...base,
      mode: "belief",
      allowed: false,
      passedCount: 6,
      totalRules: 8,
      blockerIds: ["EXIT_LIQUIDITY_TRAP_CHECK", "ENTRY_DRIFT_GUARDRAIL"],
    });
    expect(blocked).toContain("BLOCKED under discipline rules — 2 blockers");
    expect(blocked).toContain("EXIT_LIQUIDITY_TRAP_CHECK, ENTRY_DRIFT_GUARDRAIL");

    const check = guardNote({ ...base, mode: "check", allowed: true });
    expect(check).toMatch(/^APPROVED under discipline rules/);
    expect(check).not.toContain("Recommended trade");
  });
});

describe("belief view mapping", () => {
  const radar = {
    assetMap: {
      "1": {
        id: 1,
        name: "AI Compute Corp",
        symbol: "AIX",
        slug: "aix",
        resolvedAssetClass: "stocks",
      },
    },
    items: [],
    theses: [
      {
        id: 1001,
        assetId: 1,
        kind: "standard",
        side: "long",
        title: "AI capex keeps demand for data-centre chips rising",
        statement: "Hyperscaler AI spending keeps GPU and memory demand ahead of supply.",
        category: "Sector/Theme",
        horizon: "structural",
        mustBeTrue: "Cloud capex keeps growing.",
        wrongIf: "Hyperscalers cut capital spending guidance.",
        status: "active",
        importance: 88,
        backerCount: 28,
      },
    ],
  } as unknown as RadarData;

  it("maps a radar snapshot into belief docs and live match items", () => {
    const docs = beliefDocsFromRadar(radar);
    expect(docs).toHaveLength(1);
    expect(docs[0]).toMatchObject({ id: 1001, symbol: "AIX", assetClass: "stocks", wrongIf: expect.any(String) });
    const result = matchThesesToBelief({ belief: "AI capex keeps running", theses: docs });
    const items = beliefMatchesFromResult(radar, result);
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      thesisId: 1001,
      assetId: 1,
      symbol: "AIX",
      side: "long",
      wrongIf: "Hyperscalers cut capital spending guidance.",
      regime: null,
      signalLine: null,
    });
    expect(items[0].matchedTerms.length).toBeGreaterThan(0);
  });

  it("cleans context chip lists", () => {
    expect(cleanBeliefList([" AI ", "ai", 5, "Crypto", ""])).toEqual(["ai", "crypto"]);
    expect(cleanBeliefList("ai")).toEqual([]);
  });
});

describe("tracked trader catalog", () => {
  const rows: RawDirectoryTrader[] = [
    {
      id: 1,
      name: "Alpha",
      source: { platform: "X", handle: "alpha_trades", displayName: "Alpha Trader", audienceCount: 1000 },
    },
    {
      id: 1336,
      name: "Killa",
      source: { platform: "X", handle: "KillaXBT", displayName: "Killa", audienceCount: 244000 },
    },
    {
      id: 1907,
      name: "Serenity",
      source: { platform: "X", handle: "aleabitoreddit", displayName: "Serenity", audienceCount: 1070000 },
    },
    {
      id: 3,
      name: "Beta",
      source: { platform: "X", handle: "beta_calls", displayName: "Beta Calls", audienceCount: 50000 },
    },
    { id: 4, name: "No handle", source: { platform: "TELEGRAM", handle: null } },
  ];
  const rankings: RawTraderRanking[] = [
    { traderId: 1, rank: 2, positionCount: 420 },
    { traderId: 3, rank: 1, positionCount: 510 },
    { traderId: 999, rank: 3, positionCount: 999 },
  ];

  it("merges rankings, dedupes by handle, sorts most active first and keeps the full total", () => {
    const catalog = buildTraderCatalog(rows, rankings);
    expect(catalog.total).toBe(4);
    expect(catalog.traders.map((t) => t.handle)).toEqual([
      "beta_calls",
      "alpha_trades",
      "aleabitoreddit",
      "KillaXBT",
    ]);
    expect(catalog.traders[0]).toMatchObject({ calls: 510, rank: 1, audienceCount: 50000 });
    expect(catalog.traders[2]).toMatchObject({ calls: null, rank: null });
  });

  it("puts familiar handles first in quick picks, then fills with the most active accounts", () => {
    const catalog = buildTraderCatalog(rows, rankings);
    expect(catalog.featured.map((t) => t.handle)).toEqual([
      "KillaXBT",
      "aleabitoreddit",
      "beta_calls",
      "alpha_trades",
    ]);
    expect(FEATURED_HANDLES).toContain("DonAlt");
  });

  it("searches handles and display names case-insensitively, ignoring a leading @", () => {
    const { traders } = buildTraderCatalog(rows, rankings);
    expect(searchTraders(traders, "@killa").map((t) => t.handle)).toEqual(["KillaXBT"]);
    expect(searchTraders(traders, "serenity").map((t) => t.handle)).toEqual(["aleabitoreddit"]);
    expect(searchTraders(traders, "  ").length).toBe(4);
    expect(searchTraders(traders, "zzz")).toEqual([]);
  });
});
