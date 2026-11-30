import { describe, expect, it } from "vitest";
import { act, createDay, step, type Action, type DayEvent, type Session } from "../src/day";
import { MTX } from "../src/instruments";
import { newChallenge } from "../src/rules";
import { computeStats } from "../src/stats";
import { MTX_50K_PRACTICE } from "../src/rules/presets";
import type { Challenge, DayFile } from "../src/types";
import fixture from "./fixtures/scripted-day.json";

const scriptedDay = fixture as DayFile;
const ms = (h: number, m: number, s = 0) => ((h * 60 + m) * 60 + s) * 1000;
const challenge0 = () => newChallenge("c1", MTX_50K_PRACTICE, { riskPerTrade: 25000, dailyLossLimit: 25000, maxTradesPerDay: 5 }, MTX);

type Script = { afterTick: number; action: Action }[];

// 播完整天：每次 step 後，若已播放筆數 = afterTick 就 act。
function run(challenge: Challenge, day: DayFile, script: Script) {
  const created = createDay(challenge, day, MTX);
  if ("rejected" in created) throw new Error(created.rejected);
  let session: Session = created;
  const events: DayEvent[] = [];
  const rejections: string[] = [];
  while (!session.done) {
    const r = step(session);
    session = r.session;
    events.push(...r.events);
    for (const s of script.filter((s) => s.afterTick === session.i)) {
      const a = act(session, s.action);
      session = a.session;
      if (a.rejected) rejections.push(a.rejected);
    }
  }
  return { session, events, rejections };
}

// scripted-day.json：夜盤（前一晚 21:00、23:30、凌晨 04:30）與 08:44:59 的 tick 不播放；
// 日盤 08:45:00–13:39:59 共 21 筆，第 22 筆是 13:40:30 的 flat tick；13:44:00 @16900 不播放。
// MTX：每點 50、跳動 1、滑價 1 跳、手續費每邊每口 50。底線 = min(max(1,200,000, peak − 50,000), 1,250,000)。
// 每口風險 = stop × 50 + 2 × 1 × 50 + 2 × 50 = stop × 50 + 200。
const scripted: Script = [
  // #1 08:45:00 @17000 多 2 口 stop 20：entry 17001、stop 16981；風險 (1000 + 200) × 2 = 2,400。
  //    #2 17010、#3 16995、#4 16982 都 > 16981；#5 09:15 @16980 ≤ 16981 → 停損，exit = min(16981, 16980) − 1 = 16979。
  //    pnl = (16979 − 17001) × 50 × 2 − 2 × 50 × 2 = −2,200 − 200 = −2,400；1R = 20 × 50 × 2 = 2,000；R = −1.2。
  //    floorAtExit 1,200,000；balance 1,247,600。
  { afterTick: 1, action: { type: "place", order: { side: 1, qty: 2, stop: { pts: 20 } } } },
  // #6 09:30 @16990 空 3 口 stop 15、target 1.5R：entry 16989、stop 17004；
  //    target = 16989 − 1.5 × 15 = 16966.5，空單往不利方向（較高）取整 → 16967；風險 (750 + 200) × 3 = 2,850。
  //    #7 17000 < 17004 未停損；#8 16980、#9 16970 > 16967 未停利；#10 10:10 @16966 ≤ 16967 → 停利，以 16967 成交。
  //    pnl = (16967 − 16989) × (−1) × 50 × 3 − 2 × 50 × 3 = 3,300 − 300 = 3,000；1R = 15 × 50 × 3 = 2,250；R = 4/3。
  //    floorAtExit 1,200,000；balance 1,250,600。
  { afterTick: 6, action: { type: "place", order: { side: -1, qty: 3, stop: { pts: 15 }, target: { r: 1.5 } } } },
  // #11 10:30 @16970 多 1 口 stop 價 16941：entry 16971；1R = 30 × 50 = 1,500；風險 1,700。
  //    #13 11:00 @16990 移停損到 entry → stop 16971；#14 16975 > 16971 未觸發；
  //    #15 11:20 @16985 手動平倉 → exit 16985 − 1 = 16984。pnl = 13 × 50 − 100 = 550；R = 550 / 1,500 = 11/30。
  //    floorAtExit 1,200,000；balance 1,251,150。
  { afterTick: 11, action: { type: "place", order: { side: 1, qty: 1, stop: { price: 16941 } } } },
  { afterTick: 13, action: { type: "moveStopToEntry" } },
  { afterTick: 15, action: { type: "flatten" } },
  // #16 11:40 @16980 空 2 口 stop 40、target 50 點：entry 16979、stop 17019、target 16929；風險 2,200 × 2 = 4,400。
  //    #17–#21（16990、16960、16970、16955、16952）都沒碰到；#22 13:40:30 flat tick @16950 → exit 16950 + 1 = 16951。
  //    pnl = (16951 − 16979) × (−1) × 50 × 2 − 2 × 50 × 2 = 2,800 − 200 = 2,600；1R = 40 × 50 × 2 = 4,000；R = 0.65。
  //    floorAtExit 1,200,000；balance 1,253,750。（13:44 @16900 若被播放會打到停利 16929。）
  { afterTick: 16, action: { type: "place", order: { side: -1, qty: 2, stop: { pts: 40 }, target: { pts: 50 } } } },
];
// 當日 pnl = −2,400 + 3,000 + 550 + 2,600 = 3,750；eodBalance 1,253,750。
// 收盤後 peak = 1,253,750 → floor = min(max(1,200,000, 1,203,750), 1,250,000) = 1,203,750。獲利 3,750 < 75,000 → active、needMore null。
// 統計（起始 1,250,000）：4 筆，勝 3（3,000、550、2,600）敗 1（−2,400）→ winRate 0.75；
// avgWin = 6,150 / 3 = 2,050；avgLoss = −2,400；expectancy = (−1.2 + 4/3 + 11/30 + 0.65) / 4 = 1.15 / 4 = 0.2875；
// profitFactor = 6,150 / 2,400 = 2.5625；balance 路徑 1,247,600 → 1,250,600 → 1,251,150 → 1,253,750，maxDrawdown 2,400；最長連敗 1。

describe("practice day", () => {
  it("scripted day matches the hand calculation", () => {
    const { session, events, rejections } = run(challenge0(), scriptedDay, scripted);
    expect(rejections).toEqual([]);
    expect(session.i).toBe(22);
    expect(session.last?.t).toBe(ms(13, 40, 30));
    expect(events.filter((e) => e.type !== "exit").map((e) => e.type)).toEqual(["day-closed"]);

    const trades = session.challenge.trades;
    const expected = [
      { id: "1-1", exitTime: ms(9, 15), exit: 16979, exitReason: "stop", pnl: -2400, r: -1.2 },
      { id: "1-2", exitTime: ms(10, 10), exit: 16967, exitReason: "target", pnl: 3000, r: 4 / 3 },
      { id: "1-3", exitTime: ms(11, 20), exit: 16984, exitReason: "manual", pnl: 550, r: 11 / 30 },
      { id: "1-4", exitTime: ms(13, 40, 30), exit: 16951, exitReason: "flat", pnl: 2600, r: 0.65 },
    ];
    expect(trades).toHaveLength(4);
    // 手動平倉（1-3）由 act 完成，act 不回事件，所以 step 的 exit 事件只有另外三筆。
    expect(events.flatMap((e) => (e.type === "exit" ? [e.trade.id] : []))).toEqual(["1-1", "1-2", "1-4"]);
    trades.forEach((t, k) => {
      const x = expected[k];
      expect(t.id).toBe(x.id);
      expect(t.day).toBe(1);
      expect(t.exitTime).toBe(x.exitTime);
      expect(t.exit).toBe(x.exit);
      expect(t.exitReason).toBe(x.exitReason);
      expect(t.pnl).toBe(x.pnl);
      expect(t.r).toBeCloseTo(x.r, 6);
      expect(t.floorAtExit).toBe(1200000);
    });
    expect(trades[0].entry).toBe(17001);
    expect(trades[1]).toMatchObject({ entry: 16989, stop: 17004, target: 16967 });
    expect(trades[2]).toMatchObject({ entry: 16971, initialStop: 16941, stop: 16971, risk1R: 1500 });
    expect(trades[3]).toMatchObject({ entry: 16979, stop: 17019, target: 16929 });

    expect(session.challenge.days).toEqual([{ day: 1, dayId: "a1b2c3d4e5f6", pnl: 3750, eodBalance: 1253750, locked: false, traded: true }]);
    expect(events.at(-1)).toEqual({ type: "day-closed", record: session.challenge.days[0], needMore: null });
    expect(session.challenge.balance).toBe(1253750);
    expect(session.challenge.peakBalance).toBe(1253750);
    expect(session.challenge.floor).toBe(1203750);
    expect(session.challenge.status).toBe("active");

    const s = computeStats(trades, 1250000);
    expect(s.count).toBe(4);
    expect(s.winRate).toBeCloseTo(0.75, 6);
    expect(s.avgWin).toBe(2050);
    expect(s.avgLoss).toBe(-2400);
    expect(s.expectancy).toBeCloseTo(0.2875, 6);
    expect(s.profitFactor).toBeCloseTo(2.5625, 6);
    expect(s.maxDrawdown).toBe(2400);
    expect(s.longestLosingStreak).toBe(1);
  });

  it("a day is deterministic", () => {
    expect(run(challenge0(), scriptedDay, scripted).session.challenge).toEqual(run(challenge0(), scriptedDay, scripted).session.challenge);
  });

  it("flattens at flat time", () => {
    // 第 16 筆（11:40:00 @16980）買 1 口：entry 16981、stop 16941、target 17081。
    // 之後 16990/16960/16970/16955/16952 都沒碰到；13:40:30 flat tick @16950 → exit 16950 − 1 = 16949。
    // 13:44:00 @16900 那筆若被播放會打到停損，所以不該播放。
    const { session, events, rejections } = run(challenge0(), scriptedDay, [
      { afterTick: 16, action: { type: "place", order: { side: 1, qty: 1, stop: { pts: 40 }, target: { pts: 100 } } } },
    ]);
    expect(rejections).toEqual([]);
    const exits = events.flatMap((e) => (e.type === "exit" ? [e.trade] : []));
    expect(exits).toHaveLength(1);
    expect(exits[0].exitReason).toBe("flat");
    expect(exits[0].exit).toBe(16949);
    expect(exits[0].exitTime).toBe(ms(13, 40, 30));
    // (16949 − 16981) × 50 − 100 = −1700
    expect(exits[0].pnl).toBe(-1700);
    expect(events.at(-1)?.type).toBe("day-closed");
    expect(session.last?.t).toBe(ms(13, 40, 30));

    const after = step(session);
    expect(after.events).toEqual([]);
    expect(after.session).toBe(session);
    expect(after.session.last?.t).toBe(ms(13, 40, 30));
  });

  it("breach ends the challenge", () => {
    // 關掉每日上限，只剩底線 1,200,000。08:45 @17000 買 10 口 stop 200：entry 17001、stop 16801。
    // 09:05 @16930：equity = 1,250,000 + (16930 − 17001) × 500 = 1,214,500，room 14,500 > 12,500 不警示。
    // 09:08 @16920：equity = 1,209,500，room 9,500 ≤ 12,500 → warn 9500。
    // 09:10 @16901：equity = 1,250,000 − 100 × 500 = 1,200,000 = floor → breach，以 16901 − 1 = 16900 出場。
    // pnl = (16900 − 17001) × 500 − 2 × 50 × 10 = −50,500 − 1,000 = −51,500；balance 1,198,500。
    const c = newChallenge("c2", { ...MTX_50K_PRACTICE, dailyLossLimit: undefined }, { riskPerTrade: 1e9, dailyLossLimit: 1e9, maxTradesPerDay: 5 }, MTX);
    const day: DayFile = { id: "b2c3d4e5f6a1", symbol: "MTX", contract: "202612", ticks: [[ms(8, 45), 17000, 1], [ms(9, 5), 16930, 1], [ms(9, 8), 16920, 1], [ms(9, 10), 16901, 1], [ms(9, 20), 16950, 1]] };
    const { session, events } = run(c, day, [{ afterTick: 1, action: { type: "place", order: { side: 1, qty: 10, stop: { pts: 200 } } } }]);

    expect(events.map((e) => e.type)).toEqual(["warn", "exit", "breach", "day-closed"]);
    expect(events[0]).toEqual({ type: "warn", room: 9500 });
    const exit = events.flatMap((e) => (e.type === "exit" ? [e.trade] : []))[0];
    expect(exit.exitReason).toBe("breach");
    expect(exit.exit).toBe(16900);
    expect(exit.pnl).toBe(-51500);
    expect(exit.floorAtExit).toBe(1200000);
    expect(session.last?.t).toBe(ms(9, 10));
    expect(session.challenge.status).toBe("failed");
    expect(session.challenge.balance).toBe(1198500);
    expect(session.challenge.days).toEqual([{ day: 1, dayId: "b2c3d4e5f6a1", pnl: -51500, eodBalance: 1198500, locked: false, traded: true }]);

    expect(act(session, { type: "flatten" }).rejected).toBe("day-closed");
    expect(act(session, { type: "place", order: { side: 1, qty: 1, stop: { pts: 10 } } }).rejected).toBe("day-closed");
    expect(createDay(session.challenge, { ...day, id: "c3d4e5f6a1b2" }, MTX)).toEqual({ rejected: "challenge-closed" });
  });

  it("daily limit locks the rest of the day", () => {
    // 上限 = min(規則組 25,000, 個人 10,000) = 10,000。08:45 @17000 買 5 口 stop 60：entry 17001、stop 16941，
    // 每口風險 60 × 50 + 2 × 50 + 100 = 3,200，× 5 = 16,000 ≤ 25,000 可下。
    // 09:00 @16970：dayPnl = −31 × 250 = −7,750，未達上限。
    // 09:10 @16961：dayPnl = −40 × 250 = −10,000 ≤ −10,000 → daily-limit，以 16960 出場（停損 16941 未到）。
    // pnl = (16960 − 17001) × 250 − 2 × 50 × 5 = −10,250 − 500 = −10,750；balance 1,239,250。
    // 09:20 @16975 再下 1 口 → day-locked；09:30 最後一筆收盤。
    const c = newChallenge("c3", MTX_50K_PRACTICE, { riskPerTrade: 25000, dailyLossLimit: 10000, maxTradesPerDay: 5 }, MTX);
    const day: DayFile = { id: "d4e5f6a1b2c3", symbol: "MTX", contract: "202612", ticks: [[ms(8, 45), 17000, 1], [ms(9, 0), 16970, 1], [ms(9, 10), 16961, 1], [ms(9, 20), 16975, 1], [ms(9, 30), 16980, 1]] };
    const one: Action = { type: "place", order: { side: 1, qty: 1, stop: { pts: 10 } } };
    const { session, events, rejections } = run(c, day, [
      { afterTick: 1, action: { type: "place", order: { side: 1, qty: 5, stop: { pts: 60 } } } },
      { afterTick: 4, action: one },
    ]);

    expect(events.map((e) => e.type)).toEqual(["exit", "daily-limit", "day-closed"]);
    const exit = events.flatMap((e) => (e.type === "exit" ? [e.trade] : []))[0];
    expect(exit.exitReason).toBe("daily-limit");
    expect(exit.exit).toBe(16960);
    expect(exit.pnl).toBe(-10750);
    expect(rejections).toEqual(["day-locked"]);
    expect(session.challenge.trades).toHaveLength(1);
    expect(session.challenge.status).toBe("active");
    expect(session.challenge.days).toEqual([{ day: 1, dayId: "d4e5f6a1b2c3", pnl: -10750, eodBalance: 1239250, locked: true, traded: true }]);

    const next = createDay(session.challenge, { ...day, id: "e5f6a1b2c3d4" }, MTX);
    if ("rejected" in next) throw new Error(next.rejected);
    expect(next.dayNo).toBe(2);
    expect(act(next, one)).toEqual({ session: next, rejected: "no-tick" });
    expect(act(step(next).session, { type: "flatten" }).rejected).toBe("no-position");
    const placed = act(step(next).session, one);
    expect(placed.rejected).toBeUndefined();
    expect(placed.session.broker.position?.id).toBe("2-1");
  });

  it("manual flatten that reaches the daily limit locks the day", () => {
    // 上限 10,000。08:45 @17000 多 5 口 stop 60：entry 17001。09:00 @16962：dayPnl = −39 × 250 = −9,750，未達。
    // 手動平倉 → exit 16961，pnl = −40 × 250 − 500 = −10,500 ≤ −10,000 → 鎖當日；同一 tick 再下單 → day-locked。
    // 09:20 @16970 最後一筆收盤，record locked true、pnl −10,500。
    const c = newChallenge("c4", MTX_50K_PRACTICE, { riskPerTrade: 25000, dailyLossLimit: 10000, maxTradesPerDay: 5 }, MTX);
    const day: DayFile = { id: "f6a1b2c3d4e5", symbol: "MTX", contract: "202612", ticks: [[ms(8, 45), 17000, 1], [ms(9, 0), 16962, 1], [ms(9, 10), 16962, 1], [ms(9, 20), 16970, 1]] };
    const five: Action = { type: "place", order: { side: 1, qty: 5, stop: { pts: 60 } } };
    const { session, rejections } = run(c, day, [{ afterTick: 1, action: five }, { afterTick: 2, action: { type: "flatten" } }, { afterTick: 2, action: five }]);
    expect(rejections).toEqual(["day-locked"]);
    expect(session.challenge.trades.map((t) => [t.exitReason, t.pnl])).toEqual([["manual", -10500]]);
    expect(session.challenge.days).toEqual([{ day: 1, dayId: "f6a1b2c3d4e5", pnl: -10500, eodBalance: 1239500, locked: true, traded: true }]);
  });

  it("manual flatten below the floor fails the challenge", () => {
    // 無每日上限。08:45 @17000 多 10 口 stop 200：entry 17001。09:00 @16902：equity = 1,250,000 − 99 × 500 = 1,200,500 > floor。
    // 手動平倉 → exit 16901，pnl = −100 × 500 − 1,000 = −51,000，balance 1,199,000 ≤ 1,200,000 → failed、當日收盤。
    const c = newChallenge("c5", { ...MTX_50K_PRACTICE, dailyLossLimit: undefined }, { riskPerTrade: 1e9, dailyLossLimit: 1e9, maxTradesPerDay: 5 }, MTX);
    const day: DayFile = { id: "a2b3c4d5e6f7", symbol: "MTX", contract: "202612", ticks: [[ms(8, 45), 17000, 1], [ms(9, 0), 16902, 1], [ms(9, 10), 17100, 1]] };
    const ten: Action = { type: "place", order: { side: 1, qty: 10, stop: { pts: 200 } } };
    const { session, rejections } = run(c, day, [{ afterTick: 1, action: ten }, { afterTick: 2, action: { type: "flatten" } }, { afterTick: 2, action: ten }]);
    expect(rejections).toEqual(["day-closed"]);
    expect(session.i).toBe(2);
    expect(session.challenge.status).toBe("failed");
    expect(session.challenge.days).toEqual([{ day: 1, dayId: "a2b3c4d5e6f7", pnl: -51000, eodBalance: 1199000, locked: false, traded: true }]);
    expect(createDay(session.challenge, { ...day, id: "b3c4d5e6f7a2" }, MTX)).toEqual({ rejected: "challenge-closed" });
  });

  it("flat exit below the floor fails the challenge", () => {
    // 同上設定，倉位留到 13:40:30 flat tick @16902：equity 1,200,500 > floor，只發 warn（room 500）。
    // flat 出場 16901，pnl −51,000，balance 1,199,000 ≤ floor → 收盤時 failed。
    const c = newChallenge("c6", { ...MTX_50K_PRACTICE, dailyLossLimit: undefined }, { riskPerTrade: 1e9, dailyLossLimit: 1e9, maxTradesPerDay: 5 }, MTX);
    const day: DayFile = { id: "c4d5e6f7a2b3", symbol: "MTX", contract: "202612", ticks: [[ms(8, 45), 17000, 1], [ms(13, 40, 30), 16902, 1], [ms(13, 45), 17100, 1]] };
    const { session, events } = run(c, day, [{ afterTick: 1, action: { type: "place", order: { side: 1, qty: 10, stop: { pts: 200 } } } }]);
    expect(events.map((e) => e.type)).toEqual(["warn", "exit", "day-closed"]);
    expect(session.challenge.trades[0]).toMatchObject({ exitReason: "flat", exit: 16901, pnl: -51000 });
    expect(session.challenge.status).toBe("failed");
    expect(session.challenge.days[0]).toMatchObject({ pnl: -51000, eodBalance: 1199000 });
    expect(createDay(session.challenge, { ...day, id: "d5e6f7a2b3c4" }, MTX)).toEqual({ rejected: "challenge-closed" });
  });
});
