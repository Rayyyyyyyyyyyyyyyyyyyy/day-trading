import { describe, expect, it } from "vitest";
import { canPlace, closeDay, evaluateTick, floorOf, newChallenge, suggestQty } from "./index";
import { APEX_50K_EOD, MTX_50K_PRACTICE, TOPSTEP_50K } from "./presets";
import { MTX } from "../instruments";
import type { Challenge, DayRecord, PersonalRules, RuleSet } from "../types";

const personal: PersonalRules = { riskPerTrade: 5000, dailyLossLimit: 800, maxTradesPerDay: 3 };
const fresh = (rs: RuleSet = TOPSTEP_50K, p: PersonalRules = personal) => newChallenge("c1", rs, p, MTX);
const rec = (day: number, pnl: number, eodBalance: number, traded = true): DayRecord => ({ day, dayId: `d${day}`, pnl, eodBalance, locked: false, traded });

describe("rules", () => {
  it("suggestQty includes slippage and fees", () => {
    expect(suggestQty(MTX, 5000, 20, 50)).toEqual({ qty: 4, perContractRisk: 1200 });
    expect(suggestQty(MTX, 5000, 20, 3).qty).toBe(3);
  });

  it("suggestQty returns zero for a too-wide stop", () => {
    expect(suggestQty(MTX, 5000, 120, 50)).toMatchObject({ qty: 0, reason: "stop-too-wide" });
  });

  it("floor trails the peak and locks", () => {
    expect([50000, 51500, 53000].map((p) => floorOf(TOPSTEP_50K, p))).toEqual([48000, 49500, 50000]);
    expect(floorOf(APEX_50K_EOD, 53000)).toBe(51000);
  });

  it("eod and intraday floors differ", () => {
    const eod = evaluateTick(fresh(), 51000, 1000);
    expect(eod.floor).toBe(48000);
    const closed = closeDay(fresh(), rec(1, 800, 50800)).challenge;
    expect(closed.floor).toBe(48800);
    const intra = evaluateTick(fresh({ ...TOPSTEP_50K, drawdownType: "intraday" }), 51000, 1000);
    expect(intra.floor).toBe(49000);
    expect(intra.peak).toBe(51000);
  });

  it("equity equal to the floor breaches", () => {
    expect(evaluateTick(fresh(), 48000, 0)).toMatchObject({ breach: true, status: "failed" });
    expect(evaluateTick(fresh(), 48000.5, 0)).toMatchObject({ breach: false, status: "active" });
  });

  it("warns when room to floor is a quarter of max loss", () => {
    expect(evaluateTick(fresh(), 48500, 0)).toMatchObject({ warn: true, room: 500 });
    expect(evaluateTick(fresh(), 48500.5, 0).warn).toBe(false);
  });

  it("the stricter daily loss limit applies", () => {
    const r = evaluateTick(fresh(), 49200, -800);
    expect(r).toMatchObject({ dailyLimit: true, status: "active" });
    expect(evaluateTick(fresh(), 49200.5, -799.5).dailyLimit).toBe(false);
    expect(canPlace(fresh(), { locked: true, tradesOpened: 0 }, MTX, { qty: 1, stopPts: 10 })).toEqual({ ok: false, reason: "day-locked" });
  });

  it("personal caps refuse orders", () => {
    expect(canPlace(fresh(), { locked: false, tradesOpened: 3 }, MTX, { qty: 1, stopPts: 10 })).toEqual({ ok: false, reason: "trades-limit" });
    const c = fresh(TOPSTEP_50K, { ...personal, riskPerTrade: 2000 });
    expect(canPlace(c, { locked: false, tradesOpened: 0 }, MTX, { qty: 2, stopPts: 20 })).toEqual({ ok: false, reason: "risk-over-limit" });
    expect(canPlace(fresh(), { locked: false, tradesOpened: 0 }, MTX, { qty: 51, stopPts: 1 })).toEqual({ ok: false, reason: "max-contracts" });
    expect(canPlace(fresh(), { locked: false, tradesOpened: 0 }, MTX, { qty: 2, stopPts: 20 })).toEqual({ ok: true });
  });

  it("passes when target, consistency and days hold", () => {
    const a = closeDay(fresh(), rec(1, 1600, 51600));
    expect(a.challenge.status).toBe("active");
    const b = closeDay(a.challenge, rec(2, 1500, 53100));
    expect(b.challenge.status).toBe("passed");
    expect(b.needMore).toBeNull();
  });

  it("consistency exactly at the ratio is not a pass", () => {
    const a = closeDay(fresh(), rec(1, 1650, 51650));
    const b = closeDay(a.challenge, rec(2, 1350, 53000));
    expect(b.challenge.status).toBe("active");
    expect(b.needMore).toBe(0.01);
  });

  it("reports the profit still needed for consistency", () => {
    const a = closeDay(fresh(), rec(1, 1700, 51700));
    const b = closeDay(a.challenge, rec(2, 1300, 53000));
    expect(b.needMore).toBe(90.91);
  });

  it("needs the minimum number of trading days", () => {
    const rs = { ...TOPSTEP_50K, consistencyRatio: undefined };
    const a = closeDay(fresh(rs), rec(1, 3200, 53200));
    expect(a.challenge.status).toBe("active");
    const b = closeDay(a.challenge, rec(2, 0, 53200, false));
    expect(b.challenge.status).toBe("active");
    const c = closeDay(b.challenge, rec(3, 0, 53200));
    expect(c.challenge.status).toBe("passed");
  });

  it("presets hold their values", () => {
    expect(TOPSTEP_50K).toEqual({ name: "Topstep 50K", startBalance: 50000, profitTarget: 3000, maxLoss: 2000, drawdownType: "eod", floorLockAt: 50000, dailyLossLimit: 1000, consistencyRatio: 0.55, minDays: 2, maxContracts: 50 });
    expect(APEX_50K_EOD).toEqual({ name: "Apex 50K EOD", startBalance: 50000, profitTarget: 3000, maxLoss: 2000, drawdownType: "eod", dailyLossLimit: 1000, minDays: 1, maxContracts: 60 });
    expect(MTX_50K_PRACTICE).toEqual({ name: "小台 50K 練習", startBalance: 1250000, profitTarget: 75000, maxLoss: 50000, drawdownType: "eod", floorLockAt: 1250000, dailyLossLimit: 25000, consistencyRatio: 0.55, minDays: 2, maxContracts: 50 });
  });
});
