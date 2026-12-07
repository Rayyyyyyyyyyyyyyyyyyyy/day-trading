import { unrealizedPnl, type Session } from "../../day";
import { dailyLossCap, evaluateTick } from "../../rules";

// 盤中帳戶的即時值；金額與規則判定都呼叫引擎，和引擎每個 tick 的判定同源。
export function live(session: Session) {
  const { challenge: c, broker, last } = session;
  const pos = broker.position;
  const unrealized = last ? unrealizedPnl(session, last.p) : 0;
  const equity = c.balance + unrealized;
  const dayPnl = session.realized + unrealized;
  const ev = evaluateTick(c, equity, dayPnl);
  return {
    unrealized,
    r: pos ? unrealized / pos.risk1R : null,
    points: pos && last ? (last.p - pos.entry) * pos.side : null,
    equity,
    dayPnl,
    dailyLimit: dailyLossCap(c),
    room: ev.room,
    warn: ev.warn,
  };
}
