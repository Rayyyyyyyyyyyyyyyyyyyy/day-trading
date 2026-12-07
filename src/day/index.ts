import { flatten, moveStopToEntry, onTick, placeMarket, type BrokerState, type Order } from "../broker";
import { hhmmToMs, sessionTicks } from "../feed";
import { canPlace, closeDay, evaluateTick } from "../rules";
import type { Challenge, DayFile, DayRecord, ExitReason, Instrument, Tick, Trade } from "../types";

export type Action = { type: "place"; order: Order } | { type: "flatten" } | { type: "moveStopToEntry" };
export type DayEvent = { type: "exit"; trade: Trade } | { type: "breach" } | { type: "daily-limit" } | { type: "warn"; room: number } | { type: "day-closed"; record: DayRecord; needMore: number | null };
export type Session = { challenge: Challenge; instrument: Instrument; broker: BrokerState; ticks: Tick[]; i: number; last: Tick | null; dayNo: number; dayId: string; startBalance: number; realized: number; locked: boolean; tradesOpened: number; seq: number; done: boolean; flatMs: number };

// 持倉在 price 的未實現損益（不含出場成本）；沒有部位為 0。
export function unrealizedPnl(s: Session, price: number): number {
  const pos = s.broker.position;
  return pos ? (price - pos.entry) * pos.side * s.instrument.pointValue * pos.qty : 0;
}

const round2 = (x: number) => Math.round(x * 100) / 100 + 0;

export function createDay(challenge: Challenge, dayFile: DayFile, instrument: Instrument): Session | { rejected: "challenge-closed" | "no-ticks" } {
  if (challenge.status !== "active") return { rejected: "challenge-closed" };
  const ins = { ...instrument, flatTime: challenge.ruleSet.flatTime ?? instrument.flatTime };
  const ticks = sessionTicks(dayFile, ins);
  if (ticks.length === 0) return { rejected: "no-ticks" };
  return { challenge, instrument: ins, broker: { position: null }, ticks, i: 0, last: null, dayNo: challenge.days.length + 1, dayId: dayFile.id, startBalance: challenge.balance, realized: 0, locked: false, tradesOpened: 0, seq: 0, done: false, flatMs: hhmmToMs(ins.flatTime) };
}

// 平倉入帳：記下當下底線，餘額與當日已實現同步更新。
function book(s: Session, trade: Trade): Session {
  const t = { ...trade, floorAtExit: s.challenge.floor };
  const pnl = t.pnl ?? 0;
  return { ...s, realized: round2(s.realized + pnl), challenge: { ...s.challenge, balance: round2(s.challenge.balance + pnl), trades: [...s.challenge.trades, t] } };
}

function exitAll(s: Session, tick: Tick, reason: ExitReason, events: DayEvent[]): Session {
  const r = flatten(s.broker, tick, s.instrument, reason);
  if (!r.closed) return s;
  const next = book({ ...s, broker: r.state }, r.closed);
  events.push({ type: "exit", trade: next.challenge.trades.at(-1)! });
  return next;
}

function closeOut(s: Session, events: DayEvent[]): Session {
  const balance = s.challenge.balance;
  const record: DayRecord = { day: s.dayNo, dayId: s.dayId, pnl: round2(balance - s.startBalance), eodBalance: balance, locked: s.locked, traded: s.tradesOpened > 0 };
  // 收盤平倉的滑價與手續費可能把餘額壓到底線以下（盤中 equity 不含出場成本）。
  const c = balance <= s.challenge.floor ? { ...s.challenge, status: "failed" as const } : s.challenge;
  const { challenge, needMore } = closeDay(c, record);
  events.push({ type: "day-closed", record, needMore });
  return { ...s, challenge, done: true };
}

// 每 tick 與手動平倉後共用：先 breach（平倉、收盤），再每日上限（平倉、鎖當日），否則 warn。
function applyRules(s: Session, tick: Tick, events: DayEvent[]): Session {
  const unrealized = unrealizedPnl(s, tick.p);
  const ev = evaluateTick(s.challenge, s.challenge.balance + unrealized, s.realized + unrealized);
  s = { ...s, challenge: { ...s.challenge, peakBalance: ev.peak, floor: ev.floor, status: ev.status } };
  if (ev.breach) {
    s = exitAll(s, tick, "breach", events);
    events.push({ type: "breach" });
    return closeOut(s, events);
  }
  if (ev.dailyLimit && !s.locked) {
    s = { ...exitAll(s, tick, "daily-limit", events), locked: true };
    events.push({ type: "daily-limit" });
  } else if (ev.warn) events.push({ type: "warn", room: ev.room });
  return s;
}

export function step(session: Session): { session: Session; events: DayEvent[] } {
  if (session.done || session.i >= session.ticks.length) return { session, events: [] };
  const events: DayEvent[] = [];
  const tick = session.ticks[session.i];
  let s: Session = { ...session, i: session.i + 1, last: tick };

  const r = onTick(s.broker, tick, s.instrument);
  s = { ...s, broker: r.state };
  if (r.closed) {
    s = book(s, r.closed);
    events.push({ type: "exit", trade: s.challenge.trades.at(-1)! });
  }

  s = applyRules(s, tick, events);
  if (s.done) return { session: s, events };

  if (tick.t >= s.flatMs || s.i === s.ticks.length) {
    s = exitAll(s, tick, "flat", events);
    s = closeOut(s, events);
  }
  return { session: s, events };
}

export function act(session: Session, action: Action): { session: Session; rejected?: string } {
  const no = (rejected: string) => ({ session, rejected });
  if (session.done) return no("day-closed");
  if (session.challenge.status !== "active") return no("challenge-closed");
  const tick = session.last;
  if (!tick) return no("no-tick");

  if (action.type === "place") {
    const r = placeMarket(session.broker, action.order, tick, session.instrument);
    if ("rejected" in r) return no(r.rejected);
    const ok = canPlace(session.challenge, session, session.instrument, { qty: r.trade.qty, stopPts: Math.abs(r.trade.entry - r.trade.stop) });
    if (!ok.ok) return no(ok.reason);
    const seq = session.seq + 1;
    const trade = { ...r.trade, id: `${session.dayNo}-${seq}`, day: session.dayNo };
    return { session: { ...session, broker: { position: trade }, seq, tradesOpened: session.tradesOpened + 1 } };
  }
  if (!session.broker.position) return no("no-position");
  if (action.type === "moveStopToEntry") return { session: { ...session, broker: moveStopToEntry(session.broker) } };
  // act 不回事件；平倉後用同一個 tick 重判規則，否則手動平倉能躲過 breach 與每日上限。
  return { session: applyRules(exitAll(session, tick, "manual", []), tick, []) };
}
