import type { Session } from "../../day";
import { fmtMoney, fmtSigned } from "../lib/format";
import { live } from "./live";
import { dir } from "./PositionPanel";

const pct = (x: number) => `${Math.min(100, Math.max(0, x * 100))}%`;

export function AccountPanel({ session }: { session: Session }) {
  const { challenge: c, tradesOpened } = session;
  const rs = c.ruleSet;
  const { equity, dayPnl, dailyLimit, room, warn } = live(session);
  const profit = c.balance - rs.startBalance;
  return (
    <section className="pn" aria-label="帳戶與規則">
      <h3>帳戶與規則</h3>
      <div>
        <div className="row"><span className="k">餘額</span><span>{fmtMoney(c.balance)}</span></div>
        <div className="row"><span className="k">權益</span><span>{fmtMoney(equity)}</span></div>
        <div className="row"><span className="k">底線</span><span>{fmtMoney(c.floor)}</span></div>
        <div className={warn ? "row warn" : "row"} data-state={warn ? "warn" : undefined}><span className="k">距底線</span><span>{fmtMoney(room)}</span></div>
        <div className={warn ? "meter is-warn" : "meter"}><i style={{ width: pct(room / rs.maxLoss) }} /></div>
        <div className="row"><span className="k">當日 / 上限</span><span><span className={dir(dayPnl)}>{fmtSigned(dayPnl)}</span> / −{fmtMoney(dailyLimit)}</span></div>
        <div className="meter"><i style={{ width: pct(-dayPnl / dailyLimit) }} /></div>
        <div className="row"><span className="k">筆數</span><span>{tradesOpened} / {c.personal.maxTradesPerDay}</span></div>
        <div className="row"><span className="k">目標</span><span><span className={dir(profit)}>{fmtSigned(profit)}</span> / {fmtMoney(rs.profitTarget)}</span></div>
        <div className="meter"><i style={{ width: pct(profit / rs.profitTarget) }} /></div>
      </div>
    </section>
  );
}
