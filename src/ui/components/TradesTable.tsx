import type { Session } from "../../day";
import { hms } from "../lib/clock";
import { fmtMoney, fmtSigned } from "../lib/format";
import { EXIT_TEXT as EXIT } from "../lib/reasons";
import { live } from "./live";
import { dir, signedR } from "./PositionPanel";

const signedPts = (n: number | null) => (n === null ? "—" : `${n > 0 ? "+" : n < 0 ? "−" : ""}${fmtMoney(Math.abs(n))}`);

export const todayTrades = (session: Session) => session.challenge.trades.filter((t) => t.day === session.dayNo);

export function TradesTable({ session }: { session: Session }) {
  const closed = todayTrades(session);
  const pos = session.broker.position;
  const l = live(session);
  const rows = closed.map((t) => ({ t, pts: (t.exit! - t.entry) * t.side, pnl: t.pnl!, r: t.r!, exit: EXIT[t.exitReason!] }));
  if (pos) rows.push({ t: pos, pts: l.points!, pnl: l.unrealized, r: l.r!, exit: "持倉中" });
  return (
    <table aria-label="今日交易">
      <thead>
        <tr><th>#</th><th>時間</th><th>方向</th><th>口數</th><th>進</th><th>出</th><th>點數</th><th>損益</th><th>R</th><th>出場</th></tr>
      </thead>
      <tbody>
        {rows.map(({ t, pts, pnl, r, exit }, n) => (
          <tr key={t.id}>
            <td>{n + 1}</td>
            <td>{hms(t.entryTime)}</td>
            <td>{t.side === 1 ? "多" : "空"}</td>
            <td>{t.qty}</td>
            <td>{fmtMoney(t.entry)}</td>
            <td>{t.exit === undefined ? "—" : fmtMoney(t.exit)}</td>
            <td>{signedPts(pts)}</td>
            <td className={dir(pnl)}>{fmtSigned(pnl)}</td>
            <td>{signedR(r)}</td>
            <td>{exit}</td>
          </tr>
        ))}
        {rows.length === 0 && <tr><td colSpan={10} className="k">今天還沒有交易</td></tr>}
      </tbody>
    </table>
  );
}
