import { describe, expect, it } from "vitest";
import { matchThesesToBelief, type BeliefThesisDoc } from "@/lib/belief-engine";

const DOCS: BeliefThesisDoc[] = [
  {
    id: 1001,
    assetId: 1,
    symbol: "AIX",
    assetName: "AI Compute Corp",
    assetClass: "stocks",
    side: "long",
    title: "AI capex keeps demand for data-centre chips rising",
    statement: "Hyperscaler AI spending and inference growth keep GPU and memory demand ahead of supply.",
    category: "Sector/Theme",
    horizon: "structural",
    mustBeTrue: "Cloud capex keeps growing.",
    wrongIf: "Hyperscalers cut capital spending guidance.",
    backerCount: 28,
    importance: 88,
    status: "active",
  },
  {
    id: 1002,
    assetId: 2,
    symbol: "BTC",
    assetName: "Bitcoin",
    assetClass: "crypto",
    side: "long",
    title: "Leverage washout is over, so Bitcoin rebounds",
    statement: "Forced liquidations flushed leveraged longs; with selling exhausted, BTC should recover.",
    category: "Sentiment",
    horizon: "swing",
    mustBeTrue: "The decline was liquidation-driven, not a fundamentals change.",
    wrongIf: "Bitcoin breaks below the washout low.",
    backerCount: 45,
    importance: 80,
    status: "active",
  },
  {
    id: 1003,
    assetId: 3,
    symbol: "GOLD",
    assetName: "Gold",
    assetClass: "commodities",
    side: "long",
    title: "Fiscal excess and war spending debase fiat, driving money into gold",
    statement: "Large deficits and geopolitical spending push central banks and savers toward gold.",
    category: "Macro",
    horizon: "swing",
    mustBeTrue: "Fiscal deficits stay elevated.",
    wrongIf: "Real yields spike and the dollar strengthens.",
    backerCount: 18,
    importance: 70,
    status: "active",
  },
  {
    id: 1004,
    assetId: 4,
    symbol: "MEM",
    assetName: "Memory Supply Co",
    assetClass: "stocks",
    side: "long",
    title: "Memory demand outruns supply for years",
    statement: "HBM and data-centre memory shortages keep pricing elevated.",
    category: "Fundamental",
    horizon: "structural",
    mustBeTrue: "Supply additions stay slow.",
    wrongIf: "Memory pricing falls for two quarters.",
    backerCount: 21,
    importance: 75,
    status: "active",
  },
];

describe("belief engine", () => {
  it("ranks an AI belief to AI and memory theses with real terms", () => {
    const res = matchThesesToBelief({ belief: "AI capex keeps running hot into 2027", theses: DOCS });
    expect(res.matches.length).toBeGreaterThan(0);
    expect(["AIX", "MEM"]).toContain(res.matches[0].doc.symbol);
    expect(res.matchedCount).toBeGreaterThan(0);
    expect(res.evaluated).toBe(4);
    expect(res.matches[0].strength).not.toBe("loose");
  });

  it("maps a rate-cut belief to the macro thesis through financial concepts", () => {
    const res = matchThesesToBelief({
      belief: "Rate cuts are coming sooner than the market thinks",
      theses: DOCS,
    });
    expect(res.matches.length).toBeGreaterThan(0);
    expect(res.matches[0].doc.id).toBe(1003);
  });

  it("maps bitcoin / leverage language to the crypto thesis", () => {
    const res = matchThesesToBelief({
      belief: "Bitcoin bottoms after this leverage flush",
      theses: DOCS,
    });
    expect(res.matches[0].doc.symbol).toBe("BTC");
  });

  it("matches an explicit ticker mention even with few words", () => {
    const res = matchThesesToBelief({ belief: "I like $MEM here", theses: DOCS });
    expect(res.matches[0].doc.symbol).toBe("MEM");
  });

  it("returns no matches for gibberish without context", () => {
    const res = matchThesesToBelief({ belief: "zzzz qqqq xxyy", theses: DOCS });
    expect(res.matches).toEqual([]);
    expect(res.matchedCount).toBe(0);
  });

  it("uses selected narratives as a loose prior when the sentence has no keywords", () => {
    const res = matchThesesToBelief({
      belief: "zzzz qqqq xxyy",
      context: { narratives: ["crypto"], markets: [] },
      theses: DOCS,
    });
    expect(res.matches.length).toBe(1);
    expect(res.matches[0].doc.symbol).toBe("BTC");
    expect(res.matches[0].strength).toBe("loose");
  });

  it("is deterministic for identical inputs", () => {
    const input = { belief: "memory supply shortages keep pricing high", theses: DOCS };
    const a = matchThesesToBelief(input);
    const b = matchThesesToBelief(input);
    expect(a).toEqual(b);
  });
});
