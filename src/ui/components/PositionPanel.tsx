import type { Session } from "../../day";
import { fmtMoney, fmtR, fmtSigned } from "../lib/format";
import { live } from "./live";

export type PositionPanelProps = { session: Session; onFlatten: () => void; onMoveStopToEntry: () => void };

export const dir = (n: number | null | undefined) => (!n ? undefined : n > 0 ? "up" : "down");
export const signedR = (r: number | null | undefined) => (r === null || r === undefined ? "—" : `${r > 0 ? "+" : r < 0 ? "−" : ""}${fmtR(Math.abs(r))}`);

// 空手時不顯示。
export function PositionPanel({ session, onFlatten, onMoveStopToEntry }: PositionPanelProps) {
  const pos = session.broker.position;
  if (!pos) return null;
  const { unrealized, r } = live(session);
  return (
    <section className="pn" aria-label="部位">
      <h3>部位</h3>
      <div>
        <div className="row"><span>{pos.side === 1 ? "多" : "空"} {pos.qty} @ {fmtMoney(pos.entry)}</span><span>停損 {fmtMoney(pos.stop)}</span></div>
        <div className="row"><span className="k">停利</span><span>{pos.target === undefined ? "—" : fmtMoney(pos.target)}</span></div>
        <div className="row"><span className="k">未實現</span><span className={dir(unrealized)}>{fmtSigned(unrealized)} · {signedR(r)}R</span></div>
      </div>
      <div className="btns">
        <button className={pos.side === 1 ? "btn-sell" : "btn-buy"} aria-keyshortcuts="F" onClick={onFlatten}>平倉<span aria-hidden="true"> F</span></button>
        <button className="btn-ghost" disabled={pos.stop === pos.entry} onClick={onMoveStopToEntry}>停損移到成本</button>
      </div>
    </section>
  );
}
