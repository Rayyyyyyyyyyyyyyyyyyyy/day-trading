import type { ExitReason, Trade } from "../../types";
import { hms } from "../lib/clock";
import { fmtMoney, fmtR, fmtSigned } from "../lib/format";
import { canStartNextDay } from "../lib/review";
import { useStore } from "../store";
import "./ReviewPage.css";

const EXIT: Record<ExitReason, string> = { stop: "停損", target: "停利", manual: "手動平倉", flat: "收盤平倉", breach: "觸底", "daily-limit": "當日上限" };
const dir = (n: number | undefined) => (n === undefined || n === 0 ? undefined : n > 0 ? "up" : "down");
const text = (v: unknown) => (typeof v === "string" ? v : "");

function TradeTags({ trade, n, onTag }: { trade: Trade; n: number; onTag: (patch: Record<string, unknown>) => void }) {
  const { tags } = trade;
  return (
    <fieldset className="pn review-trade">
      <legend>
        #{n} {trade.side === 1 ? "多" : "空"} {trade.qty} 口 @ {fmtMoney(trade.entry)} → {trade.exit === undefined ? "—" : fmtMoney(trade.exit)}
        <span className={dir(trade.pnl)}>{fmtSigned(trade.pnl ?? null)}</span>
        <span>{fmtR(trade.r ?? null)}R</span>
        <span className="k">{trade.exitReason ? EXIT[trade.exitReason] : "—"} · {hms(trade.entryTime)}</span>
      </legend>
      <div className="review-fields">
        <label>策略 <input value={text(tags.setup)} onChange={(e) => onTag({ setup: e.target.value })} /></label>
        <fieldset className="review-rules">
          <legend>是否照規則</legend>
          <label><input type="radio" name={`rules-${trade.id}`} checked={tags.followedRules === true} onChange={() => onTag({ followedRules: true })} /> 是</label>
          <label><input type="radio" name={`rules-${trade.id}`} checked={tags.followedRules === false} onChange={() => onTag({ followedRules: false })} /> 否</label>
        </fieldset>
        <label>情緒 <input value={text(tags.emotion)} onChange={(e) => onTag({ emotion: e.target.value })} /></label>
        <label className="review-note">備註 <textarea rows={2} value={text(tags.note)} onChange={(e) => onTag({ note: e.target.value })} /></label>
      </div>
    </fieldset>
  );
}

export function ReviewPage() {
  const { challenge, session, index, setTag, startDay, setTab } = useStore();
  if (!challenge || !session?.done) return <div className="review"><p className="review-empty">收盤後會在這裡檢討當天的交易。</p></div>;

  const { dayNo, dayId } = session;
  const trades = challenge.trades.filter((t) => t.day === dayNo);
  const record = challenge.days.find((d) => d.day === dayNo);
  const date = index.find((e) => e.id === dayId)?.date ?? "—";
  const ready = canStartNextDay(challenge, dayNo);

  return (
    <div className="review">
      <section className="pn review-summary" aria-label="當日摘要">
        <h2>第 {dayNo} 天 · 真實日期 {date}</h2>
        <div className="row"><span className="k">當日損益</span><span className={dir(record?.pnl)}>{fmtSigned(record?.pnl ?? null)}</span></div>
        <div className="row"><span className="k">收盤餘額</span><span>{fmtMoney(record?.eodBalance ?? null)}</span></div>
        <div className="row"><span className="k">新底線</span><span>{fmtMoney(challenge.floor)}</span></div>
        <div className="row"><span className="k">當日鎖定</span><span className={record?.locked ? "warn" : undefined}>{record?.locked ? "是" : "否"}</span></div>
      </section>

      {trades.length === 0 ? <p className="review-empty">今天沒有交易，不需要填標籤。</p> : trades.map((t, i) => <TradeTags key={t.id} trade={t} n={i + 1} onTag={(patch) => setTag(t.id, patch)} />)}

      <div className="review-next">
        {challenge.status === "active" ? (
          <>
            <button className="btn-primary" disabled={!ready} onClick={() => void startDay()}>開始下一天</button>
            {!ready && <span className="warn">每筆交易都要回答「是否照規則」才能開始下一天</span>}
          </>
        ) : (
          <>
            <span className={`pill ${challenge.status === "passed" ? "is-pass" : "is-fail"}`}>考核已{challenge.status === "passed" ? "通過" : "失敗"}</span>
            <button className="btn-ghost" onClick={() => setTab("challenge")}>看結算</button>
          </>
        )}
      </div>
    </div>
  );
}
