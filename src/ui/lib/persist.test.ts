import { describe, expect, it } from "vitest";
import { act, createDay, type Session } from "../../day";
import { MTX } from "../../instruments";
import { newChallenge } from "../../rules";
import { MTX_50K_PRACTICE } from "../../rules/presets";
import type { DayFile } from "../../types";
import { advance } from "./playback";
import { restore, serialize } from "./persist";

const m = (h: number, min: number) => (h * 60 + min) * 60000;
const day: DayFile = { id: "d1", symbol: "MTX", contract: "x", ticks: [[m(8, 40), 19990, 1], [m(8, 45), 20000, 1], [m(8, 46), 20005, 1], [m(9, 0), 20010, 1], [m(13, 45), 20020, 1]] };

describe("persist", () => {
  it("persisted state drops ticks and restores them", () => {
    const c = newChallenge("c1", { ...MTX_50K_PRACTICE, flatTime: "10:15" }, { riskPerTrade: 10000, dailyLossLimit: 20000, maxTradesPerDay: 5 }, MTX);
    let s = advance(createDay(c, day, MTX) as Session, m(8, 45)).session;
    s = act(s, { type: "place", order: { side: 1, qty: 1, stop: { pts: 10 } } }).session;
    s = advance(s, m(8, 46)).session;
    const state = { settings: { upColor: "red" }, challenge: s.challenge, session: s, simMs: m(8, 46) + 500, dayId: "d1" };

    const saved = serialize(state);
    expect(saved).not.toContain("ticks");
    expect(restore(saved, day)).toEqual(state);

    const idle = { settings: {}, challenge: c, session: null, simMs: 0, dayId: null };
    expect(restore(serialize(idle), null)).toEqual(idle);
  });
});
