import type { Trade } from "../types";

export type Stats = { count: number; winRate: number | null; avgWin: number | null; avgLoss: number | null; expectancy: number | null; profitFactor: number | null; maxDrawdown: number; longestLosingStreak: number };

const round2 = (x: number) => Math.round(x * 100) / 100 + 0;
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const mean = (xs: number[]) => (xs.length ? sum(xs) / xs.length : null);
// 只算已平倉的（pnl 已定），保持傳入順序（= 平倉順序）。
const closed = (trades: Trade[]) => trades.filter((t): t is Trade & { pnl: number } => t.pnl !== undefined);

export function computeStats(trades: Trade[], startBalance: number): Stats {
  const c = closed(trades);
  const wins = c.filter((t) => t.pnl > 0).map((t) => t.pnl);
  const losses = c.filter((t) => t.pnl < 0).map((t) => t.pnl);
  const rs = c.flatMap((t) => (t.r === undefined ? [] : [t.r]));

  let balance = startBalance, peak = startBalance, maxDrawdown = 0, streak = 0, longestLosingStreak = 0;
  for (const t of c) {
    balance += t.pnl;
    peak = Math.max(peak, balance);
    maxDrawdown = Math.max(maxDrawdown, peak - balance);
    streak = t.pnl < 0 ? streak + 1 : 0;
    longestLosingStreak = Math.max(longestLosingStreak, streak);
  }

  const avgWin = mean(wins);
  const avgLoss = mean(losses);
  return {
    count: c.length,
    winRate: c.length ? wins.length / c.length : null,
    avgWin: avgWin === null ? null : round2(avgWin),
    avgLoss: avgLoss === null ? null : round2(avgLoss),
    expectancy: mean(rs),
    profitFactor: losses.length ? sum(wins) / Math.abs(sum(losses)) : null,
    maxDrawdown: round2(maxDrawdown),
    longestLosingStreak,
  };
}

// 底線取每筆平倉當下的 floorAtExit；缺值代表資料不完整，直接丟錯而不是默默補 0。
export function equityCurve(trades: Trade[], startBalance: number): { day: number; t: number; balance: number; floor: number }[] {
  let cum = 0;
  return closed(trades).map((t) => {
    if (t.exitTime === undefined || t.floorAtExit === undefined) throw new Error(`closed trade ${t.id} missing exitTime or floorAtExit`);
    cum += t.pnl;
    return { day: t.day, t: t.exitTime, balance: round2(startBalance + cum), floor: t.floorAtExit };
  });
}
