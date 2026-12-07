import type { Challenge, DayRecord, Instrument, PersonalRules, RuleSet } from "../types";

const round2 = (x: number) => Math.round(x * 100) / 100 + 0;

export function perContractRisk(i: Instrument, stopPts: number): number {
  return stopPts * i.pointValue + 2 * i.slippageTicks * i.tickSize * i.pointValue + 2 * i.feePerSide;
}

export function suggestQty(i: Instrument, riskBudget: number, stopPts: number, maxContracts: number): { qty: number; perContractRisk: number; reason?: "stop-too-wide" } {
  const pcr = perContractRisk(i, stopPts);
  const qty = Math.min(Math.floor(riskBudget / pcr), maxContracts);
  return qty === 0 ? { qty, perContractRisk: pcr, reason: "stop-too-wide" } : { qty, perContractRisk: pcr };
}

export function floorOf(rs: RuleSet, peak: number): number {
  return Math.min(Math.max(rs.startBalance - rs.maxLoss, peak - rs.maxLoss), rs.floorLockAt ?? Infinity);
}

export function newChallenge(id: string, ruleSet: RuleSet, personal: PersonalRules, instrument: Instrument): Challenge {
  return { id, ruleSet, personal, instrument, status: "active", balance: ruleSet.startBalance, peakBalance: ruleSet.startBalance, floor: floorOf(ruleSet, ruleSet.startBalance), days: [], trades: [] };
}

// 每日虧損上限：規則組與個人上限取嚴者。
export const dailyLossCap = (c: Challenge): number => Math.min(c.ruleSet.dailyLossLimit ?? Infinity, c.personal.dailyLossLimit);

export function evaluateTick(c: Challenge, equity: number, dayPnl: number) {
  const rs = c.ruleSet;
  const peak = rs.drawdownType === "intraday" ? Math.max(c.peakBalance, equity) : c.peakBalance;
  const floor = floorOf(rs, peak);
  const breach = equity <= floor;
  const room = equity - floor;
  return {
    breach,
    dailyLimit: dayPnl <= -dailyLossCap(c),
    room,
    warn: !breach && room <= 0.25 * rs.maxLoss,
    peak,
    floor,
    status: breach ? ("failed" as const) : c.status,
  };
}

export function canPlace(c: Challenge, day: { locked: boolean; tradesOpened: number }, i: Instrument, req: { qty: number; stopPts: number }): { ok: true } | { ok: false; reason: "day-locked" | "trades-limit" | "max-contracts" | "risk-over-limit" } {
  if (day.locked) return { ok: false, reason: "day-locked" };
  if (day.tradesOpened >= c.personal.maxTradesPerDay) return { ok: false, reason: "trades-limit" };
  if (req.qty > c.ruleSet.maxContracts) return { ok: false, reason: "max-contracts" };
  if (req.qty * perContractRisk(i, req.stopPts) > c.personal.riskPerTrade) return { ok: false, reason: "risk-over-limit" };
  return { ok: true };
}

export function closeDay(c: Challenge, record: DayRecord): { challenge: Challenge; needMore: number | null } {
  const rs = c.ruleSet;
  const days = [...c.days, record];
  const peakBalance = Math.max(c.peakBalance, record.eodBalance);
  const next: Challenge = { ...c, days, balance: record.eodBalance, peakBalance, floor: floorOf(rs, peakBalance) };
  if (c.status !== "active") return { challenge: next, needMore: null };

  const profit = record.eodBalance - rs.startBalance;
  const bestDay = Math.max(...days.map((d) => d.pnl));
  const tradedDays = days.filter((d) => d.traded).length;
  const ratio = rs.consistencyRatio;
  // 浮點安全：0.55 × 3000 = 1650.0000000000002，直接比會誤判通過
  const consistent = (p: number) => ratio === undefined || bestDay < ratio * p - 1e-6;

  if (profit >= rs.profitTarget && consistent(profit) && tradedDays >= rs.minDays) {
    return { challenge: { ...next, status: "passed" }, needMore: null };
  }
  if (profit < rs.profitTarget || ratio === undefined || consistent(profit)) return { challenge: next, needMore: null };
  let cents = Math.max(1, Math.floor((bestDay / ratio - profit) * 100) - 1);
  while (!consistent(profit + cents / 100)) cents++;
  return { challenge: next, needMore: round2(cents / 100) };
}
