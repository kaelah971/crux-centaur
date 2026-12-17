import { describe, expect, it } from "vitest";
import { plainCopy } from "../lib/copy";

describe("plainCopy", () => {
  it("rewrites legacy position and exit wording", () => {
    expect(plainCopy("Armed kill-switch on LONG BTC — Leverage washout is over")).toBe(
      "Opened paper position on LONG BTC — Leverage washout is over",
    );
    expect(plainCopy("Kill-switch fired on LONG CRWV — backer attrition")).toBe(
      "Exit triggered on LONG CRWV — backer attrition",
    );
    expect(plainCopy("Paper ticket armed: LONG NVDA")).toBe("Paper position opened: LONG NVDA");
  });

  it("rewrites legacy rule labels and evidence fields", () => {
    expect(plainCopy("Explicit wrong-if kill-switch rule")).toBe("Written invalidation rule");
    expect(plainCopy("Trap side")).toBe("Crowded side");
    expect(plainCopy("Exit-Liquidity Trap · trap side LONG")).toBe("Crowded trade · crowded side LONG");
    expect(plainCopy("−25.42% chase · avg entry $59,057.90")).toBe("−25.42% move · avg entry $59,057.90");
  });

  it("keeps clean copy unchanged", () => {
    const clean = "Opened paper position on LONG CRWV — AI buildout spending sustains demand.";
    expect(plainCopy(clean)).toBe(clean);
  });
});
