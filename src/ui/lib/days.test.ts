import { describe, expect, it } from "vitest";
import { MTX } from "../../instruments";
import { newChallenge } from "../../rules";
import { MTX_50K_PRACTICE } from "../../rules/presets";
import type { DayRecord, IndexEntry } from "../../types";
import { pickUnusedDay } from "./days";

const entry = (id: string): IndexEntry => ({ id, date: "2020-01-06", contract: "x", open: null, high: null, low: null, close: null, rangePts: null, volume: null, flags: [] });
const index = ["a", "b", "c"].map(entry);
const rec = (day: number, dayId: string): DayRecord => ({ day, dayId, pnl: 0, eodBalance: 1250000, locked: false, traded: false });

describe("days", () => {
  it("picks only unused days and reports exhaustion", () => {
    const c = newChallenge("c1", MTX_50K_PRACTICE, { riskPerTrade: 10000, dailyLossLimit: 20000, maxTradesPerDay: 5 }, MTX);
    const used = { ...c, days: [rec(1, "a"), rec(2, "b")] };
    expect(pickUnusedDay(index, used, null)).toBe("c");
    expect(pickUnusedDay(index, { ...c, days: [rec(1, "a")] }, { dayId: "b" })).toBe("c");
    expect(pickUnusedDay(index, used, { dayId: "c" })).toBeNull();
  });
});
