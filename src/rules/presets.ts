import type { RuleSet } from "../types";

export const TOPSTEP_50K: RuleSet = {
  name: "Topstep 50K",
  startBalance: 50000,
  profitTarget: 3000,
  maxLoss: 2000,
  drawdownType: "eod",
  floorLockAt: 50000,
  dailyLossLimit: 1000,
  consistencyRatio: 0.55,
  minDays: 2,
  maxContracts: 50,
};

export const APEX_50K_EOD: RuleSet = {
  name: "Apex 50K EOD", // 未查證
  startBalance: 50000, // 未查證
  profitTarget: 3000, // 未查證
  maxLoss: 2000, // 未查證
  drawdownType: "eod", // 未查證
  dailyLossLimit: 1000, // 未查證
  minDays: 1, // 未查證
  maxContracts: 60, // 未查證
};

export const MTX_50K_PRACTICE: RuleSet = {
  name: "小台 50K 練習",
  startBalance: 1250000,
  profitTarget: 75000,
  maxLoss: 50000,
  drawdownType: "eod",
  floorLockAt: 1250000,
  dailyLossLimit: 25000,
  consistencyRatio: 0.55,
  minDays: 2,
  maxContracts: 50,
};
