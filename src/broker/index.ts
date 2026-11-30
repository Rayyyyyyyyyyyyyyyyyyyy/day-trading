import type { ExitReason, Instrument, Tick, Trade } from "../types";

export type BrokerState = { position: Trade | null };
export type Order = { side: 1 | -1; qty: number; stop?: { pts: number } | { price: number }; target?: { pts: number } | { r: number } };
export type RejectReason = "stop-required" | "bad-stop" | "position-open" | "bad-qty" | "bad-target";

const round2 = (x: number) => Math.round(x * 100) / 100 + 0;
const isTick = (x: number, tickSize: number) => Math.abs(x / tickSize - Math.round(x / tickSize)) < 1e-9;

export function placeMarket(state: BrokerState, order: Order, tick: Tick, ins: Instrument): { state: BrokerState; trade: Trade } | { state: BrokerState; rejected: RejectReason } {
  const reject = (rejected: RejectReason) => ({ state, rejected });
  if (state.position) return reject("position-open");
  if (!order.stop) return reject("stop-required");
  const { side, qty } = order;
  if (!Number.isInteger(qty) || qty <= 0) return reject("bad-qty");
  const entry = tick.p + side * ins.slippageTicks * ins.tickSize;
  let stop: number;
  if ("pts" in order.stop) {
    if (!(order.stop.pts > 0) || !isTick(order.stop.pts, ins.tickSize)) return reject("bad-stop");
    stop = entry - side * order.stop.pts;
  } else {
    stop = order.stop.price;
    if (side * (entry - stop) <= 0 || !isTick(stop, ins.tickSize)) return reject("bad-stop");
  }
  let target: number | undefined;
  if (order.target) {
    if ("pts" in order.target ? !(order.target.pts > 0) || !isTick(order.target.pts, ins.tickSize) : !(order.target.r > 0)) return reject("bad-target");
    if ("pts" in order.target) target = entry + side * order.target.pts;
    else {
      const units = Math.round(((entry + side * order.target.r * Math.abs(entry - stop)) / ins.tickSize) * 1e6) / 1e6;
      target = (side === 1 ? Math.floor(units) : Math.ceil(units)) * ins.tickSize;
    }
  }
  const trade: Trade = { id: "", day: 0, side, qty, entryTime: tick.t, entry, stop, initialStop: stop, ...(target !== undefined && { target }), risk1R: Math.abs(entry - stop) * ins.pointValue * qty, tags: {} };
  return { state: { position: trade }, trade };
}

function close(pos: Trade, tick: Tick, exit: number, reason: ExitReason, ins: Instrument) {
  const pnl = round2((exit - pos.entry) * pos.side * ins.pointValue * pos.qty - 2 * ins.feePerSide * pos.qty);
  const closed: Trade = { ...pos, exitTime: tick.t, exit, exitReason: reason, pnl, r: pnl / pos.risk1R };
  return { state: { position: null }, closed };
}

export function onTick(state: BrokerState, tick: Tick, ins: Instrument): { state: BrokerState; closed: Trade | null } {
  const pos = state.position;
  if (!pos) return { state, closed: null };
  const slip = ins.slippageTicks * ins.tickSize;
  const { side, stop, target } = pos;
  if (side * (tick.p - stop) <= 0) return close(pos, tick, (side === 1 ? Math.min(stop, tick.p) : Math.max(stop, tick.p)) - side * slip, "stop", ins);
  if (target !== undefined && side * (tick.p - target) >= 0) return close(pos, tick, target, "target", ins);
  return { state, closed: null };
}

export function flatten(state: BrokerState, tick: Tick, ins: Instrument, reason: ExitReason): { state: BrokerState; closed: Trade | null } {
  const pos = state.position;
  if (!pos) return { state, closed: null };
  return close(pos, tick, tick.p - pos.side * ins.slippageTicks * ins.tickSize, reason, ins);
}

export function moveStopToEntry(state: BrokerState): BrokerState {
  return state.position ? { position: { ...state.position, stop: state.position.entry } } : state;
}
