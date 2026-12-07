import { useEffect, useMemo } from "react";
import { clocks } from "../lib/clock";
import { useStore } from "../store";
import { AccountPanel } from "./AccountPanel";
import { Chart } from "./Chart";
import { live } from "./live";
import { OrderPanel } from "./OrderPanel";
import { PositionPanel } from "./PositionPanel";
import { TopBar } from "./TopBar";
import { TradesTable, todayTrades } from "./TradesTable";
import "./TradingPage.css";

const FETCH = "python3 scripts/fetch_taifex.py";

// 漲跌色掛在根元素（theme.css 的 :root[data-updown]），所有分頁共用。
export function useUpDown(redUp: boolean) {
  useEffect(() => {
    document.documentElement.dataset.updown = redUp ? "red-up" : "green-up";
  }, [redUp]);
}

// 頂列跨分頁常駐，由 App 放在各分頁之上。
export function TradingTopBar() {
  const st = useStore();
  const { session, challenge, phase } = st;
  useUpDown(st.settings.redUp);
  const date = session && st.index.find((e) => e.id === session.dayId)?.date;
  const running = phase.kind === "playing";
  return (
    <TopBar
      title={challenge?.ruleSet.name ?? null}
      dayNo={session?.dayNo ?? null}
      status={challenge?.status ?? null}
      warn={session ? live(session).warn : false}
      clock={session ? clocks(st.simMs, session.instrument, date ?? "1970-01-01") : null}
      playing={running}
      canPlay={running || phase.kind === "paused"}
      speed={st.speed}
      timeframe={st.timeframe}
      tab={st.tab}
      onPlayPause={running ? st.pause : st.play}
      onNextBar={st.nextBar}
      onSpeed={st.setSpeed}
      onTimeframe={st.setTimeframe}
      onTab={st.setTab}
    />
  );
}

export function TradingPage() {
  const st = useStore();
  const { phase, session } = st;
  const trades = useMemo(() => (session ? todayTrades(session) : []), [session?.challenge.trades, session?.dayNo]);

  if (phase.kind === "no-data")
    return (
      <div className="tp-empty">
        <p>{phase.reason === "used-up" ? "資料已用完，請執行" : "還沒有行情資料，請先執行"}</p>
        <code>{FETCH}</code>
      </div>
    );
  if (phase.kind === "no-challenge" || !session && phase.kind !== "loading" && phase.kind !== "error")
    return <div className="tp-empty"><p>還沒有進行中的考核，到「考核」分頁開始一次。</p></div>;

  const ready = session && phase.kind !== "loading" && phase.kind !== "error";
  return (
    <div className="tp">
      <div className="tp-chart">
        {phase.kind === "loading" && <div className="tp-skeleton skeleton" role="status" aria-label="載入中" />}
        {phase.kind === "error" && (
          <div className="tp-error" role="alert">
            <p>這天的資料載入失敗：{phase.message}</p>
            <button className="btn-primary" onClick={st.retry}>重試</button>
          </div>
        )}
        {ready && <Chart ticks={session.ticks} played={session.i} minutes={st.timeframe} instrument={session.instrument} trades={trades} position={session.broker.position} redUp={st.settings.redUp} />}
      </div>
      <aside className="tp-side">
        {ready && (
          <>
            <OrderPanel
              session={session}
              form={{ stopPts: st.stopPts, targetMode: st.targetMode, targetValue: st.targetValue, qtyOverride: st.qtyOverride }}
              rejection={st.lastRejection}
              onForm={st.setForm}
              onPlace={st.place}
              onCloseAndReview={st.closeAndReview}
              onSettlement={() => st.setTab("challenge")}
            />
            <PositionPanel session={session} onFlatten={st.flatten} onMoveStopToEntry={st.moveStopToEntry} />
            <AccountPanel session={session} />
          </>
        )}
      </aside>
      <div className="tp-bottom">{ready && <TradesTable session={session} />}</div>
    </div>
  );
}
