import { useEffect, useRef } from "react";
import { CandlestickSeries, createChart, createSeriesMarkers, LineStyle, type AutoscaleInfo, type IChartApi, type IPriceLine, type ISeriesApi, type ISeriesMarkersPluginApi, type SeriesMarker, type Time, type UTCTimestamp } from "lightweight-charts";
import { buildBars, hhmmToMs } from "../../feed";
import type { Bar, Instrument, Tick, Trade } from "../../types";

export type ChartProps = {
  ticks: Tick[]; // 當天全部盤中 tick（session.ticks）
  played: number; // 已播放筆數（session.i）
  minutes: 1 | 5;
  instrument: Instrument;
  trades: Trade[]; // 當天已平倉的交易
  position: Trade | null;
  redUp: boolean;
};

const UP = { red: "#ef5350", green: "#26a69a" };
const LINE = "#d1d4dc";

// t 是交易日 00:00 起算的毫秒，基準日 1970-01-01 讓日期對使用者隱藏。
const toTime = (ms: number) => (ms / 1000) as UTCTimestamp;
const hhmm = (time: Time) => new Date((time as number) * 1000).toISOString().slice(11, 16);
const candle = (b: Bar) => ({ time: toTime(b.t), open: b.o, high: b.h, low: b.l, close: b.c });

export function Chart({ ticks, played, minutes, instrument, trades, position, redUp }: ChartProps) {
  const box = useRef<HTMLDivElement>(null);
  const api = useRef<{ chart: IChartApi; series: ISeriesApi<"Candlestick">; markers: ISeriesMarkersPluginApi<Time>; lines: IPriceLine[] } | null>(null);
  // 增量更新的進度：哪一份 ticks、哪個週期、已畫幾筆、最後一根 K 從第幾筆開始、共幾根。
  const drawn = useRef({ ticks: null as Tick[] | null, minutes: 0, start: 0, count: 0, lastBarAt: 0, bars: 0 });
  const start = hhmmToMs(instrument.sessionStart);
  const { tickSize } = instrument;

  useEffect(() => {
    const el = box.current!;
    const chart = createChart(el, {
      autoSize: true,
      layout: { background: { color: "#131722" }, textColor: "#9598a1", fontFamily: "-apple-system, 'PingFang TC', 'Noto Sans TC', sans-serif", attributionLogo: false },
      grid: { vertLines: { color: "#1f2430" }, horzLines: { color: "#1f2430" } },
      rightPriceScale: { borderColor: "#2a2e39" },
      timeScale: { borderColor: "#2a2e39", timeVisible: true, tickMarkFormatter: hhmm },
      localization: { timeFormatter: hhmm },
    });
    const series = chart.addSeries(CandlestickSeries);
    api.current = { chart, series, markers: createSeriesMarkers(series, []), lines: [] };
    drawn.current = { ticks: null, minutes: 0, start: 0, count: 0, lastBarAt: 0, bars: 0 };
    return () => { chart.remove(); api.current = null; };
  }, []);

  useEffect(() => {
    const decimals = String(tickSize).split(".")[1]?.length ?? 0;
    api.current!.series.applyOptions({ priceFormat: { type: "price", precision: decimals, minMove: tickSize } });
  }, [tickSize]);

  useEffect(() => {
    const [up, down] = redUp ? [UP.red, UP.green] : [UP.green, UP.red];
    api.current!.series.applyOptions({ upColor: up, downColor: down, borderUpColor: up, borderDownColor: down, wickUpColor: up, wickDownColor: down });
  }, [redUp]);

  // 播放中只 update 最後一根；換一天、換週期、倒退（還原）時整批 setData。
  useEffect(() => {
    const { series } = api.current!;
    const d = drawn.current;
    const size = minutes * 60000;
    const barOf = (t: number) => start + Math.floor((t - start) / size) * size;
    if (d.ticks !== ticks || d.minutes !== minutes || d.start !== start || played < d.count) {
      const bars = buildBars(ticks.slice(0, played), minutes, start);
      series.setData(bars.map(candle));
      Object.assign(d, { ticks, minutes, start, count: played, lastBarAt: 0, bars: bars.length });
    } else if (played > d.count) {
      const tail = buildBars(ticks.slice(d.lastBarAt, played), minutes, start);
      for (const b of tail) series.update(candle(b));
      d.bars += tail.length - (d.count > 0 ? 1 : 0);
      d.count = played;
    }
    if (played > 0) {
      let k = played - 1;
      const last = barOf(ticks[k].t);
      while (k > 0 && barOf(ticks[k - 1].t) === last) k--;
      d.lastBarAt = k;
    }
    box.current!.dataset.bars = String(d.bars);
  }, [ticks, played, minutes, start]);

  useEffect(() => {
    const a = api.current!;
    for (const l of a.lines) a.series.removePriceLine(l);
    const specs = position ? ([["entry", "進場", position.entry, LineStyle.Solid], ["stop", "停損", position.stop, LineStyle.Dashed], ["target", "停利", position.target, LineStyle.Dotted]] as const) : [];
    const shown = specs.filter(([, , price]) => price !== undefined);
    a.lines = shown.map(([, title, price, lineStyle]) => a.series.createPriceLine({ price: price!, title, lineStyle, color: LINE, lineWidth: 1, axisLabelVisible: true }));
    box.current!.dataset.lines = shown.map(([key]) => key).join(",");
    // 自動縮放預設只看 K 棒；把部位的線一起納入，停損停利才不會落在畫面外。
    const prices = shown.map(([, , price]) => price!);
    a.series.applyOptions({
      autoscaleInfoProvider: (base: () => AutoscaleInfo | null) => {
        const r = base();
        if (!r?.priceRange || prices.length === 0) return r;
        return { ...r, priceRange: { minValue: Math.min(r.priceRange.minValue, ...prices), maxValue: Math.max(r.priceRange.maxValue, ...prices) } };
      },
    });
  }, [position]);

  useEffect(() => {
    const size = minutes * 60000;
    const at = (t: number) => toTime(start + Math.floor((t - start) / size) * size);
    const [up, down] = redUp ? [UP.red, UP.green] : [UP.green, UP.red];
    const all = position ? [...trades, position] : trades;
    const markers: SeriesMarker<Time>[] = all.flatMap((tr, n) => {
      const text = String(n + 1);
      const entry: SeriesMarker<Time> = tr.side === 1
        ? { time: at(tr.entryTime), position: "belowBar", shape: "arrowUp", color: up, text }
        : { time: at(tr.entryTime), position: "aboveBar", shape: "arrowDown", color: down, text };
      const exit: SeriesMarker<Time>[] = tr.exitTime === undefined ? [] : [{ time: at(tr.exitTime), position: tr.side === 1 ? "aboveBar" : "belowBar", shape: "circle", color: LINE, text }];
      return [entry, ...exit];
    }).sort((x, y) => (x.time as number) - (y.time as number));
    api.current!.markers.setMarkers(markers);
    box.current!.dataset.markers = String(markers.length);
  }, [trades, position, minutes, start, redUp]);

  return <div ref={box} role="img" aria-label="K 線圖" style={{ width: "100%", height: "100%" }} />;
}
