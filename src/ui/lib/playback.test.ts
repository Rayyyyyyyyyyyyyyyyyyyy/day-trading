import { describe, expect, it } from "vitest";
import { act, createDay, type Session } from "../../day";
import { hhmmToMs } from "../../feed";
import { MTX } from "../../instruments";
import { newChallenge } from "../../rules";
import { MTX_50K_PRACTICE } from "../../rules/presets";
import { advance, nextBar } from "./playback";

const at = (hhmmss: string) => hhmmToMs(hhmmss.slice(0, 5)) + Number(hhmmss.slice(6) || 0) * 1000;
const ticks: [number, number, number][] = [
  [at("08:45:00"), 20000, 1], [at("08:45:30"), 19990, 1], [at("08:46:10"), 19995, 1], [at("08:46:40"), 19996, 1],
  [at("08:58:00"), 20010, 1], [at("08:58:30"), 20012, 1], [at("13:40:00"), 20020, 1],
];
const start = () => {
  const c = newChallenge("c1", MTX_50K_PRACTICE, { riskPerTrade: 10000, dailyLossLimit: 20000, maxTradesPerDay: 5 }, MTX);
  return createDay(c, { id: "d1", symbol: "MTX", contract: "x", ticks }, MTX) as Session;
};

describe("playback", () => {
  it("advance stops at the target time and collects events", () => {
    const first = advance(start(), at("08:45:00")).session;
    const placed = act(first, { type: "place", order: { side: 1, qty: 1, stop: { pts: 10 } } }).session;
    const { session, events } = advance(placed, at("08:46:00"));
    expect(session.i).toBe(2);
    expect(session.last?.t).toBe(at("08:45:30"));
    expect(events).toContainEqual(expect.objectContaining({ type: "exit", trade: expect.objectContaining({ exitReason: "stop" }) }));
  });

  it("next bar skips empty minutes", () => {
    const s = advance(start(), at("08:46:10")).session;
    const r = nextBar(s, 1);
    expect(r.session.last?.t).toBe(at("08:58:00"));
    expect(r.simMs).toBe(at("08:58:00"));
    expect(r.session.i).toBe(5);
  });

  it("advance stops at day close", () => {
    const r = advance(start(), at("23:59:00"));
    expect(r.session.done).toBe(true);
    expect(r.events.some((e) => e.type === "day-closed")).toBe(true);
    const again = advance(r.session, at("23:59:59"));
    expect(again.session).toBe(r.session);
    expect(again.events).toEqual([]);
  });
});
