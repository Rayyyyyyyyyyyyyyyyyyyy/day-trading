import type { Stats } from "../../stats";

const DASH = "—";

export const fmtMoney = (n: number | null) => (n === null ? DASH : n.toLocaleString("en-US", { maximumFractionDigits: 2 }));
export const fmtR = (n: number | null) => (n === null ? DASH : n.toFixed(2));
export const fmtPct = (n: number | null) => (n === null ? DASH : `${(n * 100).toFixed(1)}%`);
export const fmtSigned = (n: number | null) => (n === null ? DASH : n > 0 ? `▲ +${fmtMoney(n)}` : n < 0 ? `▼ −${fmtMoney(-n)}` : "0");

export const fmtStats = (s: Stats): Record<keyof Stats, string> => ({
  count: String(s.count),
  winRate: fmtPct(s.winRate),
  avgWin: fmtSigned(s.avgWin),
  avgLoss: fmtSigned(s.avgLoss),
  expectancy: fmtR(s.expectancy),
  profitFactor: fmtR(s.profitFactor),
  maxDrawdown: fmtMoney(s.maxDrawdown),
  longestLosingStreak: String(s.longestLosingStreak),
});
