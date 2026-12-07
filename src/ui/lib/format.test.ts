import { describe, expect, it } from "vitest";
import { fmtMoney, fmtPct, fmtR, fmtSigned, fmtStats } from "./format";

describe("format", () => {
  it("formats money, R, percent, direction and null", () => {
    expect(fmtMoney(1234567.891)).toBe("1,234,567.89");
    expect(fmtR(1.5)).toBe("1.50");
    expect(fmtPct(0.4567)).toBe("45.7%");
    expect(fmtSigned(1200)).toBe("▲ +1,200");
    expect(fmtSigned(-850.5)).toBe("▼ −850.5");
    expect([fmtMoney(null), fmtR(null), fmtPct(null), fmtSigned(null)]).toEqual(["—", "—", "—", "—"]);
  });

  it("fmtStats formats every statistic", () => {
    expect(fmtStats({ count: 4, winRate: 0.5, avgWin: 1500, avgLoss: -700, expectancy: 0.25, profitFactor: null, maxDrawdown: 1400, longestLosingStreak: 2 }))
      .toEqual({ count: "4", winRate: "50.0%", avgWin: "▲ +1,500", avgLoss: "▼ −700", expectancy: "0.25", profitFactor: "—", maxDrawdown: "1,400", longestLosingStreak: "2" });
  });
});
