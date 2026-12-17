import { describe, expect, it } from "vitest";
import {
  buildShareCaption,
  buildXIntentUrl,
  sanitizeBelief,
  thesisCardApiUrl,
  thesisSharePath,
} from "../lib/share-card";

describe("sanitizeBelief", () => {
  it("collapses whitespace, strips control characters and caps at 110 chars", () => {
    expect(sanitizeBelief("  AI   capex\n\tkeeps running hot  ")).toBe("AI capex keeps running hot");
    expect(sanitizeBelief("a\u0000b\u001fc")).toBe("a b c");
    expect(sanitizeBelief("x".repeat(300)).length).toBe(110);
  });
  it("returns empty string for non-strings", () => {
    expect(sanitizeBelief(null)).toBe("");
    expect(sanitizeBelief(undefined)).toBe("");
    expect(sanitizeBelief(42)).toBe("");
    expect(sanitizeBelief({})).toBe("");
  });
});

describe("thesisSharePath / thesisCardApiUrl", () => {
  it("builds a share path with and without a belief", () => {
    expect(thesisSharePath(1344, 1)).toBe("/thesis/1344?a=1");
    expect(thesisSharePath(1344, 1, "AI capex keeps running hot")).toBe(
      "/thesis/1344?a=1&b=AI%20capex%20keeps%20running%20hot",
    );
    expect(thesisSharePath(1344, 1, "   ")).toBe("/thesis/1344?a=1");
  });

  it("builds card PNG URLs with optional belief and download flag", () => {
    expect(thesisCardApiUrl(1344, 1)).toBe("/api/thesis-card/1344?a=1");
    expect(thesisCardApiUrl(1344, 1, { belief: "My take", download: true })).toBe(
      "/api/thesis-card/1344?a=1&b=My+take&download=1",
    );
  });
});

describe("buildShareCaption", () => {
  it("includes side, symbol, invalidation rule and the Centaur credit", () => {
    const caption = buildShareCaption({
      symbol: "BTC",
      side: "long",
      title: "Leverage washout is over, so Bitcoin rebounds",
      wrongIf: "Bitcoin breaks below the low of the washout in the following sessions instead of recovering.",
    });
    expect(caption).toContain("LONG BTC: Leverage washout is over");
    expect(caption).toContain("Invalidated if: Bitcoin breaks below the low of the washout");
    expect(caption).toContain("@centaur_io");
    expect(caption.length).toBeLessThanOrEqual(250);
  });

  it("stays inside X's 280-character budget even with a long belief, title and invalidation rule", () => {
    const caption = buildShareCaption({
      symbol: "LONGASSET",
      side: "short",
      title: "T".repeat(300),
      wrongIf: "W".repeat(300),
      belief: "B".repeat(300),
    });
    expect(caption.length).toBeLessThanOrEqual(250);
    // X counts every link as 23 characters regardless of its real length.
    expect(caption.length + 23).toBeLessThanOrEqual(280);
    expect(caption.startsWith('My take: "')).toBe(true);
    expect(caption).toContain("Invalidated if: ");
    expect(caption).toContain("via CRUX");
  });

  it("uses SHORT and drops the invalidation line when there is no invalidation rule", () => {
    const caption = buildShareCaption({ symbol: "nvda", side: "short", title: "Down it goes" });
    expect(caption.startsWith("SHORT NVDA: Down it goes")).toBe(true);
    expect(caption).not.toContain("Invalidated if:");
    expect(caption).toContain("@centaur_io");
  });

  it("includes the belief line when a take is supplied", () => {
    const caption = buildShareCaption({
      symbol: "ARTY",
      side: "long",
      title: "Growing AI usage keeps demand for AI compute rising",
      belief: "AI capex keeps running hot into 2027",
    });
    expect(caption.startsWith('My take: "AI capex keeps running hot into 2027"')).toBe(true);
    expect(caption.length).toBeLessThanOrEqual(250);
  });
});

describe("buildXIntentUrl", () => {
  it("encodes both caption and page URL into an X post intent", () => {
    const url = buildXIntentUrl("LONG BTC: test & more", "https://crux-centaur.vercel.app/thesis/1344?a=1&b=hi");
    expect(url.startsWith("https://x.com/intent/post?text=")).toBe(true);
    expect(url).toContain(encodeURIComponent("LONG BTC: test & more"));
    expect(url).toContain(encodeURIComponent("https://crux-centaur.vercel.app/thesis/1344?a=1&b=hi"));
    expect(url).toContain("&url=");
  });
});
