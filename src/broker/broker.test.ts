import { describe, expect, it } from "vitest";
import { flatten, moveStopToEntry, onTick, placeMarket, type BrokerState } from "./index";
import { MNQ, MTX } from "../instruments";
import type { Trade } from "../types";

const empty: BrokerState = { position: null };
const tk = (p: number, t = 1) => ({ t, p, v: 1 });
const open = (state = empty, order: Parameters<typeof placeMarket>[1] = { side: 1, qty: 2, stop: { pts: 20 } }, p = 20000) => {
  const r = placeMarket(state, order, tk(p, 0), MTX);
  if (!("trade" in r)) throw new Error("rejected");
  return r;
};

describe("broker", () => {
  it("long market fill adds slippage", () => {
    const { trade, state } = open();
    expect(trade).toMatchObject({ side: 1, qty: 2, entry: 20001, stop: 19981, initialStop: 19981, risk1R: 2000, entryTime: 0, tags: {} });
    expect(state.position).toBe(trade);
  });

  it("short order takes a stop price", () => {
    const { trade } = open(empty, { side: -1, qty: 1, stop: { price: 20019 } });
    expect(trade).toMatchObject({ entry: 19999, stop: 20019, risk1R: 1000 });
  });

  it("rejects orders without stop or with an open position", () => {
    const r1 = placeMarket(empty, { side: 1, qty: 1 }, tk(20000), MTX);
    expect(r1).toEqual({ state: empty, rejected: "stop-required" });
    expect(r1.state).toBe(empty);
    const { state } = open();
    const r2 = placeMarket(state, { side: 1, qty: 1, stop: { pts: 5 } }, tk(20000), MTX);
    expect(r2).toMatchObject({ rejected: "position-open" });
    expect(r2.state).toBe(state);
    // position-open wins over stop-required
    expect(placeMarket(state, { side: 1, qty: 1 }, tk(20000), MTX)).toMatchObject({ rejected: "position-open" });
  });

  it("rejects bad stops", () => {
    for (const stop of [{ pts: 0 }, { pts: -5 }, { pts: 1.5 }, { price: 20010 }]) {
      expect(placeMarket(empty, { side: 1, qty: 1, stop }, tk(20000), MTX)).toMatchObject({ rejected: "bad-stop" });
    }
    expect(placeMarket(empty, { side: -1, qty: 1, stop: { price: 19990 } }, tk(20000), MTX)).toMatchObject({ rejected: "bad-stop" });
  });

  it("stop fills at stop minus slippage", () => {
    const { state } = open();
    const r = onTick(state, tk(19981), MTX);
    expect(r.state.position).toBeNull();
    expect(r.closed).toMatchObject({ exit: 19980, exitReason: "stop", exitTime: 1, pnl: -2300 });
    expect(r.closed!.r).toBeCloseTo(-1.15, 6);
  });

  it("gap through stop fills at the gap price", () => {
    const { state } = open();
    const r = onTick(state, tk(19975), MTX);
    expect(r.closed).toMatchObject({ exit: 19974, exitReason: "stop", pnl: -2900 });
    expect(r.closed!.r).toBeCloseTo(-1.45, 6);
  });

  it("target in R fills at the target price", () => {
    const { state, trade } = open(empty, { side: 1, qty: 2, stop: { pts: 20 }, target: { r: 2 } });
    expect(trade.target).toBe(20041);
    expect(onTick(state, tk(20040), MTX).closed).toBeNull();
    const r = onTick(state, tk(20041), MTX);
    expect(r.closed).toMatchObject({ exit: 20041, exitReason: "target", pnl: 3800 });
    expect(r.closed!.r).toBeCloseTo(1.9, 6);
  });

  it("target in R rounds against the trader, target in pts is exact", () => {
    expect(open(empty, { side: 1, qty: 1, stop: { pts: 5 }, target: { r: 1.5 } }).trade.target).toBe(20008); // 20001+7.5 -> floor
    expect(open(empty, { side: -1, qty: 1, stop: { pts: 5 }, target: { r: 1.5 } }).trade.target).toBe(19992); // 19999-7.5=19991.5 -> ceil
    expect(open(empty, { side: 1, qty: 1, stop: { pts: 5 }, target: { pts: 10 } }).trade.target).toBe(20011);
  });

  it("flatten exits with slippage", () => {
    const { state } = open();
    const r = flatten(state, tk(20010), MTX, "manual");
    expect(r.closed).toMatchObject({ exit: 20009, exitReason: "manual", pnl: 600 });
    expect(r.state.position).toBeNull();
    expect(flatten(empty, tk(1), MTX, "manual")).toEqual({ state: empty, closed: null });
    expect(onTick(empty, tk(1), MTX).closed).toBeNull();
  });

  it("stop moved to entry keeps the original 1R", () => {
    const { state } = open();
    const moved = moveStopToEntry(state);
    expect(moved.position).toMatchObject({ stop: 20001, initialStop: 19981, risk1R: 2000 });
    expect(state.position!.stop).toBe(19981);
    expect(moveStopToEntry(empty)).toBe(empty);
    const r = onTick(moved, tk(20001), MTX);
    expect(r.closed).toMatchObject({ exit: 20000, exitReason: "stop", pnl: -300 });
    expect(r.closed!.r).toBeCloseTo(-0.15, 6);
  });

  it("MNQ quarter-point ticks", () => {
    const r = placeMarket(empty, { side: 1, qty: 3, stop: { pts: 10 } }, tk(18000.25), MNQ);
    const { state, trade } = r as { state: BrokerState; trade: Trade };
    expect(trade.entry).toBe(18000.5);
    const c = flatten(state, tk(18010), MNQ, "manual").closed!;
    expect(c.exit).toBe(18009.75);
    expect(c.pnl).toBe(52.5);
  });

  it("rejects bad qty and bad targets", () => {
    const go = (order: Parameters<typeof placeMarket>[1]) => placeMarket(empty, order, tk(20000), MNQ);
    for (const qty of [0, -2, 1.5]) expect(go({ side: 1, qty, stop: { pts: 10 } })).toEqual({ state: empty, rejected: "bad-qty" });
    for (const target of [{ pts: 0 }, { pts: 0.1 }, { r: 0 }]) expect(go({ side: 1, qty: 1, stop: { pts: 10 }, target })).toEqual({ state: empty, rejected: "bad-target" });
  });
});
