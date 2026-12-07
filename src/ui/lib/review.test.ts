import { describe, expect, it } from "vitest";
import { MTX } from "../../instruments";
import { newChallenge } from "../../rules";
import { MTX_50K_PRACTICE } from "../../rules/presets";
import type { Trade } from "../../types";
import { canStartNextDay } from "./review";

const trade = (id: string, tags: Record<string, unknown>): Trade => ({ id, day: 1, side: 1, qty: 1, entryTime: 0, entry: 100, stop: 90, initialStop: 90, risk1R: 500, pnl: 100, tags });

describe("review", () => {
  it("next day requires followed rules on every trade", () => {
    const c = newChallenge("c1", MTX_50K_PRACTICE, { riskPerTrade: 10000, dailyLossLimit: 20000, maxTradesPerDay: 5 }, MTX);
    expect(canStartNextDay({ ...c, trades: [trade("1-1", { followedRules: true }), trade("1-2", { setup: "突破" })] }, 1)).toBe(false);
    expect(canStartNextDay({ ...c, trades: [trade("1-1", { followedRules: true }), trade("1-2", { followedRules: false })] }, 1)).toBe(true);
    expect(canStartNextDay({ ...c, trades: [trade("1-1", {})] }, 2)).toBe(true);
  });
});
