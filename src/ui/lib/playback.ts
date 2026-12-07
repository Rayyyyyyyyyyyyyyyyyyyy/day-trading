import { step, type DayEvent, type Session } from "../../day";
import { hhmmToMs } from "../../feed";

export function advance(session: Session, toMs: number): { session: Session; events: DayEvent[] } {
  let s = session;
  const events: DayEvent[] = [];
  while (!s.done && s.i < s.ticks.length && s.ticks[s.i].t <= toMs) {
    const r = step(s);
    s = r.session;
    events.push(...r.events);
  }
  return { session: s, events };
}

// 逐筆 step，直到踏上一筆所屬 K 線晚於目前 K 線的 tick（含該筆）；K 線從 session 開盤起算。
export function nextBar(session: Session, minutes: number): { session: Session; events: DayEvent[]; simMs: number } {
  const start = hhmmToMs(session.instrument.sessionStart);
  const bar = (t: number) => Math.floor((t - start) / (minutes * 60000));
  const current = session.last ? bar(session.last.t) : -Infinity;
  let s = session;
  const events: DayEvent[] = [];
  while (!s.done && s.i < s.ticks.length) {
    const r = step(s);
    s = r.session;
    events.push(...r.events);
    if (bar(s.last!.t) > current) break;
  }
  return { session: s, events, simMs: s.last?.t ?? start };
}
