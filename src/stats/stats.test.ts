import { describe, expect, it } from "vitest";
import { computeStats, equityCurve } from "./index";
import type { Trade } from "../types";

// 手寫的最小 Trade；只填統計會用到的欄位，其餘給固定值。
const trade = (over: Partial<Trade> & { pnl?: number; r?: number }): Trade => ({
  id: "t", day: 1, side: 1, qty: 1, entryTime: 0, entry: 20000, stop: 19990, initialStop: 19990, risk1R: 100,
  tags: {}, ...over,
});

describe("stats", () => {
  it("computes the core statistics", () => {
    const trades = [
      trade({ id: "a", pnl: 300, r: 1.5, exitTime: 1, floorAtExit: 48000 }),
      trade({ id: "b", pnl: -100, r: -0.5, exitTime: 2, floorAtExit: 48000 }),
      trade({ id: "c", pnl: -200, r: -1, exitTime: 3, floorAtExit: 48000 }),
      trade({ id: "d", pnl: 500, r: 2.5, exitTime: 4, floorAtExit: 48000 }),
    ];
    const s = computeStats(trades, 50000);
    expect(s.count).toBe(4);
    expect(s.winRate).toBe(0.5);
    expect(s.avgWin).toBe(400);
    expect(s.avgLoss).toBe(-150);
    expect(s.expectancy).toBeCloseTo(0.625, 6);
    expect(s.profitFactor).toBeCloseTo(8 / 3, 6);
    expect(s.maxDrawdown).toBe(300);
    expect(s.longestLosingStreak).toBe(2);
  });

  it("zero denominators give null", () => {
    const none = computeStats([], 50000);
    expect(none).toEqual({
      count: 0, winRate: null, avgWin: null, avgLoss: null, expectancy: null, profitFactor: null,
      maxDrawdown: 0, longestLosingStreak: 0,
    });

    const winsOnly = computeStats(
      [trade({ pnl: 100, r: 1, exitTime: 1 }), trade({ pnl: 200, r: 2, exitTime: 2 })],
      50000,
    );
    expect(winsOnly.profitFactor).toBeNull();
    expect(winsOnly.avgLoss).toBeNull();
    expect(winsOnly.longestLosingStreak).toBe(0);
  });

  it("breakeven ends a losing streak", () => {
    const s = computeStats(
      [trade({ pnl: -100, r: -1, exitTime: 1 }), trade({ pnl: 0, r: 0, exitTime: 2 }), trade({ pnl: -100, r: -1, exitTime: 3 })],
      50000,
    );
    expect(s.longestLosingStreak).toBe(1);
    expect(s.winRate).toBe(0);
  });

  it("equity curve carries the floor in effect", () => {
    const curve = equityCurve(
      [
        trade({ id: "a", day: 1, pnl: 1000, r: 1, exitTime: 100, floorAtExit: 48000 }),
        trade({ id: "b", day: 1, pnl: 500, r: 0.5, exitTime: 200, floorAtExit: 48000 }),
        trade({ id: "c", day: 2, pnl: -200, r: -0.2, exitTime: 300, floorAtExit: 49500 }),
      ],
      50000,
    );
    expect(curve).toEqual([
      { day: 1, t: 100, balance: 51000, floor: 48000 },
      { day: 1, t: 200, balance: 51500, floor: 48000 },
      { day: 2, t: 300, balance: 51300, floor: 49500 },
    ]);
  });
});
