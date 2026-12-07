import { useEffect, useMemo, useRef } from "react";
import { createChart, LineSeries, LineStyle, LineType, type Time, type UTCTimestamp } from "lightweight-charts";
import { computeStats, equityCurve, type Stats } from "../../stats";
import { hms } from "../lib/clock";
import { fmtMoney, fmtSigned, fmtStats } from "../lib/format";
import { useStore } from "../store";
import "./StatsPage.css";

type Curve = ReturnType<typeof equityCurve>;

// 平均賺與平均賠併成一格，湊成 brief 的七個數字。
const STAT_ITEMS: [string, (f: Record<keyof Stats, string>) => string][] = [
  ["筆數", (f) => f.count],
  ["勝率", (f) => f.winRate],
  ["平均賺／賠", (f) => `${f.avgWin} / ${f.avgLoss}`],
  ["期望值（R）", (f) => f.expectancy],
  ["獲利因子", (f) => f.profitFactor],
  ["最大回撤", (f) => f.maxDrawdown],
  ["最長連敗", (f) => f.longestLosingStreak],
];

const dir = (n: number) => (n > 0 ? "up" : n < 0 ? "down" : undefined);

function EquityChart({ curve }: { curve: Curve }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = box.current!;
    const style = getComputedStyle(el);
    const css = (name: string) => style.getPropertyValue(name).trim();
    // 跨天的 t 會重複，橫軸改用平倉序號（第 1 筆 = 1 秒）。
    const at = (time: Time) => curve[(time as number) - 1];
    const chart = createChart(el, {
      autoSize: true,
      layout: { background: { color: css("--bg") }, textColor: css("--text-dim"), fontFamily: style.fontFamily, attributionLogo: false },
      grid: { vertLines: { color: css("--line-soft") }, horzLines: { color: css("--line-soft") } },
      rightPriceScale: { borderColor: css("--line") },
      timeScale: { borderColor: css("--line"), tickMarkFormatter: (time: Time) => `#${time as number}` },
      localization: { priceFormatter: (p: number) => fmtMoney(p), timeFormatter: (time: Time) => `#${time as number} · 第 ${at(time)?.day} 天 ${hms(at(time)?.t ?? 0)}` },
    });
    const time = (i: number) => (i + 1) as UTCTimestamp;
    chart.addSeries(LineSeries, { color: css("--accent"), lineWidth: 2, title: "淨值" }).setData(curve.map((p, i) => ({ time: time(i), value: p.balance })));
    chart.addSeries(LineSeries, { color: css("--fail"), lineWidth: 1, lineStyle: LineStyle.Dashed, lineType: LineType.WithSteps, title: "底線" }).setData(curve.map((p, i) => ({ time: time(i), value: p.floor })));
    chart.timeScale().fitContent();
    return () => chart.remove();
  }, [curve]);
  return <div ref={box} className="equity-chart" role="img" aria-label={`淨值曲線與底線，共 ${curve.length} 筆平倉`} data-points={`equity:${curve.length},floor:${curve.length}`} />;
}

export function StatsPage() {
  const challenge = useStore((s) => s.challenge);
  const trades = challenge?.trades;
  const start = challenge?.ruleSet.startBalance ?? 0;
  const stats = useMemo(() => (trades ? computeStats(trades, start) : null), [trades, start]);
  const curve = useMemo(() => (trades ? equityCurve(trades, start) : []), [trades, start]);

  return (
    <div className="stats">
      {!stats || stats.count === 0 ? (
        <p className="stats-empty">完成第一筆交易後，這裡會出現統計與淨值曲線。</p>
      ) : (
        <>
          <dl className="stats-grid">
            {STAT_ITEMS.map(([label, pick]) => (
              <div key={label}><dt>{label}</dt><dd>{pick(fmtStats(stats))}</dd></div>
            ))}
          </dl>
          <section className="pn" aria-label="淨值曲線">
            <h3>淨值曲線 · <span className="fail">底線</span></h3>
            <EquityChart curve={curve} />
          </section>
        </>
      )}
      {challenge && challenge.days.length > 0 && (
        <section className="pn" aria-label="每日列表">
          <h3>每日</h3>
          <table>
            <thead><tr><th>天</th><th>損益</th><th>收盤餘額</th><th>有交易</th><th>鎖定</th></tr></thead>
            <tbody>
              {challenge.days.map((d) => (
                <tr key={d.day}>
                  <td>第 {d.day} 天</td>
                  <td className={dir(d.pnl)}>{fmtSigned(d.pnl)}</td>
                  <td>{fmtMoney(d.eodBalance)}</td>
                  <td>{d.traded ? "是" : "否"}</td>
                  <td className={d.locked ? "warn" : undefined}>{d.locked ? "是" : "否"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </div>
  );
}
