import type { Challenge } from "../../types";
import { SPEEDS, type Speed, type Tab } from "../store";

export type TopBarProps = {
  title: string | null;
  dayNo: number | null;
  status: Challenge["status"] | null;
  warn: boolean;
  clock: { exchange: string; taiwan: string | null } | null;
  playing: boolean;
  canPlay: boolean;
  speed: Speed;
  timeframe: 1 | 5;
  tab: Tab;
  onPlayPause: () => void;
  onNextBar: () => void;
  onSpeed: (speed: Speed) => void;
  onTimeframe: (minutes: 1 | 5) => void;
  onTab: (tab: Tab) => void;
};

const TABS: [Tab, string][] = [["trading", "交易"], ["review", "檢討"], ["stats", "統計"], ["challenge", "考核"]];
const STATUS = { active: ["進行中", ""], passed: ["通過", " is-pass"], failed: ["失敗", " is-fail"] } as const;

export function TopBar(p: TopBarProps) {
  return (
    <header className="top">
      <b>當沖練習</b>
      <nav className="tabs" role="tablist" aria-label="分頁">
        {TABS.map(([key, label]) => (
          <button key={key} role="tab" aria-selected={p.tab === key} onClick={() => p.onTab(key)}>{label}</button>
        ))}
      </nav>
      {p.title && <span>{p.title}{p.dayNo !== null && ` · 第 ${p.dayNo} 天`}</span>}
      {p.status && <span className={`pill${STATUS[p.status][1]}`}>{STATUS[p.status][0]}</span>}
      {p.warn && <span className="warn" role="status">● 距底線剩 25% 以內</span>}
      <div className="play">
        {p.clock && (
          <span className="clock">
            {p.clock.taiwan ? `交易所 ${p.clock.exchange} · 台灣 ${p.clock.taiwan}` : p.clock.exchange}
          </span>
        )}
        <button aria-label="播放／暫停" aria-pressed={p.playing} aria-keyshortcuts="Space" disabled={!p.canPlay} onClick={p.onPlayPause}>{p.playing ? "⏸" : "▶"}</button>
        <button aria-label="下一根" aria-keyshortcuts="ArrowRight" disabled={!p.canPlay} onClick={p.onNextBar}>→</button>
        <select aria-label="速度" value={p.speed} onChange={(e) => p.onSpeed(Number(e.target.value) as Speed)}>
          {SPEEDS.map((s) => <option key={s} value={s}>{s}x</option>)}
        </select>
        <span className="seg">
          {([1, 5] as const).map((m) => (
            <button key={m} aria-pressed={p.timeframe === m} onClick={() => p.onTimeframe(m)}>{m}分</button>
          ))}
        </span>
      </div>
    </header>
  );
}
