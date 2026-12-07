import { useEffect, useId, useRef } from "react";
import type { Session } from "../../day";
import { fmtMoney, fmtSigned } from "../lib/format";
import { preview } from "../lib/orderPreview";
import { reasonText } from "../lib/reasons";
import type { OrderForm } from "../store";
import { live } from "./live";

export type OrderPanelProps = {
  session: Session;
  form: OrderForm;
  rejection: { code: string } | null;
  onForm: (patch: Partial<OrderForm>) => void;
  onPlace: (side: 1 | -1) => void;
  onCloseAndReview: () => void;
  onSettlement: () => void;
};

const STOP_CODES = ["stop-required", "bad-stop"];
const num = (v: string) => (v === "" ? null : Number(v));

export function OrderPanel({ session, form, rejection, onForm, onPlace, onCloseAndReview, onSettlement }: OrderPanelProps) {
  const id = useId();
  const stopRef = useRef<HTMLInputElement>(null);
  // lastRejection 每次都是新物件，同一代碼連續被拒也會再移一次焦點。
  useEffect(() => {
    if (rejection && STOP_CODES.includes(rejection.code)) stopRef.current?.focus();
  }, [rejection]);

  const { challenge: c, instrument } = session;
  if (c.status === "failed")
    return (
      <section className="pn" aria-label="下單">
        <h3>下單</h3>
        <p className="fail">考核失敗：權益觸及底線 {fmtMoney(c.floor)}</p>
        <a className="link" href="#challenge" onClick={(e) => { e.preventDefault(); onSettlement(); }}>查看結算</a>
      </section>
    );
  if (session.locked) {
    const { dayPnl, dailyLimit } = live(session);
    return (
      <section className="pn" aria-label="下單">
        <h3>下單</h3>
        <p className="warn">今日已鎖定：當日損益 {fmtSigned(dayPnl)} 已達上限 −{fmtMoney(dailyLimit)}</p>
        <div className="btns"><button className="btn-primary" disabled={session.done} onClick={onCloseAndReview}>收盤並檢討</button></div>
      </section>
    );
  }

  const p = form.stopPts !== null && form.stopPts > 0 ? preview(session, { stopPts: form.stopPts, qty: form.qtyOverride ?? undefined }) : null;
  const blocked = session.done ? (c.status === "active" ? "day-closed" : "challenge-closed") : session.broker.position ? "position-open" : p?.suggested === 0 ? "stop-too-wide" : null;
  // 擋住按鈕的原因是現況，優先於上一次被拒的原因。
  const why = blocked ?? rejection?.code;

  return (
    <section className="pn" aria-label="下單">
      <h3>下單</h3>
      <div className="row">
        <label className="k" htmlFor={`${id}-stop`}>停損（點）</label>
        <input id={`${id}-stop`} ref={stopRef} type="number" min={instrument.tickSize} step={instrument.tickSize} value={form.stopPts ?? ""} onChange={(e) => onForm({ stopPts: num(e.target.value) })} />
      </div>
      <div className="row">
        <label className="k" htmlFor={`${id}-target`}>停利</label>
        <span className="pair">
          <select aria-label="單位" value={form.targetMode} onChange={(e) => onForm({ targetMode: e.target.value as OrderForm["targetMode"] })}>
            <option value="none">無</option>
            <option value="r">R</option>
            <option value="pts">點</option>
          </select>
          <input id={`${id}-target`} type="number" min={0} disabled={form.targetMode === "none"} value={form.targetValue ?? ""} onChange={(e) => onForm({ targetValue: num(e.target.value) })} />
        </span>
      </div>
      <div className="row">
        <span className="k"><label htmlFor={`${id}-qty`}>口數</label>{p && form.qtyOverride !== null && `（建議 ${p.suggested}）`}</span>
        <input id={`${id}-qty`} type="number" min={1} step={1} value={form.qtyOverride ?? p?.suggested ?? ""} onChange={(e) => onForm({ qtyOverride: num(e.target.value) })} />
      </div>
      <div className="row"><span className="k">風險 · 1R</span><span>{p ? `${fmtMoney(p.risk)} · ${fmtMoney(p.oneR)}` : "—"}</span></div>
      <div className="row"><span className="k">下單後距底線</span><span>{p ? fmtMoney(p.roomAfter) : "—"}</span></div>
      <div className="btns">
        <button className="btn-buy" aria-keyshortcuts="B" disabled={blocked !== null} onClick={() => onPlace(1)}>做多<span aria-hidden="true"> B</span></button>
        <button className="btn-sell" aria-keyshortcuts="S" disabled={blocked !== null} onClick={() => onPlace(-1)}>做空<span aria-hidden="true"> S</span></button>
      </div>
      <p className="reason" role="status">{why ? reasonText(why) : ""}</p>
    </section>
  );
}
