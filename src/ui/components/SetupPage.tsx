import { useState, type FormEvent } from "react";
import { MNQ, MTX } from "../../instruments";
import { computeStats } from "../../stats";
import type { Challenge, PersonalRules, RuleSet } from "../../types";
import { fmtMoney, fmtPct, fmtSigned, fmtStats } from "../lib/format";
import { canStartNextDay } from "../lib/review";
import { applyLength, presetsFor, type PracticeLength } from "../lib/setup";
import { useStore, type State } from "../store";
import "./SetupPage.css";

const INSTRUMENTS = { MTX, MNQ };
const FETCH = "python3 scripts/fetch_taifex.py";

export function SetupPage() {
  const challenge = useStore((s) => s.challenge);
  if (!challenge) return <SetupForm />;
  return <div className="setup">{challenge.status === "active" ? <Progress challenge={challenge} /> : <Settlement challenge={challenge} />}</div>;
}

function DataHint() {
  const phase = useStore((s) => s.phase);
  if (phase.kind !== "no-data") return null;
  return (
    <p className="reason" role="status">
      {phase.reason === "used-up" ? "資料已用完" : "還沒有行情資料"}，請執行 <code>{FETCH}</code>
    </p>
  );
}

function Field({ label, name, value, step = 1, optional }: { label: string; name: string; value: number | undefined; step?: number; optional?: boolean }) {
  return (
    <label className="row">
      <span className="k">{label}</span>
      <input type="number" name={name} defaultValue={value} min={0} step={step} required={!optional} />
    </label>
  );
}

function SetupForm() {
  const startChallenge = useStore((s) => s.startChallenge);
  const redUp = useStore((s) => s.settings.redUp);
  const setSettings = useStore((s) => s.setSettings);
  const loading = useStore((s) => s.phase.kind === "loading");
  const symbol = "MTX"; // MNQ 尚無資料，選單裡停用
  const presets = presetsFor(symbol);
  const [presetIdx, setPresetIdx] = useState(0);
  const preset = presets[presetIdx];

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const num = (k: string) => Number(f.get(k));
    const opt = (k: string) => (f.get(k) === "" ? undefined : num(k));
    const startBalance = num("startBalance");
    const consistency = opt("consistencyPct");
    const ruleSet: RuleSet = {
      name: preset.name,
      startBalance,
      profitTarget: num("profitTarget"),
      maxLoss: num("maxLoss"),
      drawdownType: f.get("drawdownType") === "intraday" ? "intraday" : "eod",
      // 底線鎖定點跟著起始餘額平移，改了起始餘額仍鎖在同樣的相對位置。
      ...(preset.floorLockAt !== undefined && { floorLockAt: preset.floorLockAt - preset.startBalance + startBalance }),
      ...(opt("dailyLossLimit") !== undefined && { dailyLossLimit: opt("dailyLossLimit") }),
      ...(consistency !== undefined && { consistencyRatio: consistency / 100 }),
      minDays: num("minDays"),
      maxContracts: num("maxContracts"),
    };
    const personal: PersonalRules = { riskPerTrade: num("riskPerTrade"), dailyLossLimit: num("personalDaily"), maxTradesPerDay: num("maxTradesPerDay") };
    const instrument = INSTRUMENTS[symbol];
    void startChallenge(applyLength(ruleSet, instrument, f.get("length") as PracticeLength), personal, instrument);
  };

  return (
    <form className="setup" onSubmit={submit}>
      <section className="pn">
        <h3>商品與規則組</h3>
        <label className="row">
          <span className="k">商品</span>
          <select name="symbol" defaultValue={symbol}>
            <option value="MTX">小台 MTX</option>
            <option value="MNQ" disabled>
              MNQ（尚無 MNQ 資料）
            </option>
          </select>
        </label>
        <label className="row">
          <span className="k">規則組</span>
          <select value={presetIdx} onChange={(e) => setPresetIdx(Number(e.target.value))}>
            {presets.map((p, i) => (
              <option key={p.name} value={i}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
      </section>

      {/* key：換規則組時用新預設值重建未受控欄位 */}
      <div className="setup-cols" key={preset.name}>
        <fieldset className="pn">
          <legend>考核規則</legend>
          <Field label={`起始餘額（${INSTRUMENTS[symbol].currency}）`} name="startBalance" value={preset.startBalance} />
          <Field label="獲利目標" name="profitTarget" value={preset.profitTarget} />
          <Field label="最大虧損" name="maxLoss" value={preset.maxLoss} />
          <label className="row">
            <span className="k">回撤類型</span>
            <select name="drawdownType" defaultValue={preset.drawdownType}>
              <option value="eod">收盤計算</option>
              <option value="intraday">盤中計算</option>
            </select>
          </label>
          <Field label="每日虧損上限" name="dailyLossLimit" value={preset.dailyLossLimit} optional />
          <Field label="一致性上限（%）" name="consistencyPct" value={preset.consistencyRatio === undefined ? undefined : Math.round(preset.consistencyRatio * 100)} optional />
          <Field label="最少交易天數" name="minDays" value={preset.minDays} />
          <Field label="口數上限" name="maxContracts" value={preset.maxContracts} />
          <p className="k setup-note">每日虧損上限、一致性留空表示不限。</p>
        </fieldset>

        <fieldset className="pn">
          <legend>個人風控</legend>
          <Field label="每筆風險" name="riskPerTrade" value={preset.maxLoss / 5} />
          <Field label="每日停損" name="personalDaily" value={preset.dailyLossLimit ?? preset.maxLoss / 2} />
          <Field label="每日筆數上限" name="maxTradesPerDay" value={5} />
        </fieldset>
      </div>

      <div className="setup-cols">
        <fieldset className="pn">
          <legend>練習長度</legend>
          <label className="row">
            <span>完整日盤</span>
            <input type="radio" name="length" value="full" defaultChecked />
          </label>
          <label className="row">
            <span>開盤 90 分鐘</span>
            <input type="radio" name="length" value="open90" />
          </label>
        </fieldset>

        <fieldset className="pn">
          <legend>漲跌色</legend>
          <label className="row">
            <span>
              紅漲綠跌 <span className="up">▲</span> <span className="down">▼</span>
            </span>
            <input type="radio" name="updown" checked={redUp} onChange={() => setSettings({ redUp: true })} />
          </label>
          <label className="row">
            <span>綠漲紅跌</span>
            <input type="radio" name="updown" checked={!redUp} onChange={() => setSettings({ redUp: false })} />
          </label>
        </fieldset>
      </div>

      <div className="pn">
        <DataHint />
        <div className="btns">
          <button type="submit" className="btn-primary" disabled={loading}>
            開始考核
          </button>
        </div>
      </div>
    </form>
  );
}

// 開始下一天被擋的原因；null 表示可以開始。條件與 store.startDay 相同。
function nextDayBlock({ challenge, session, phase }: Pick<State, "session" | "phase"> & { challenge: Challenge }): string | null {
  if (phase.kind === "loading") return "載入中";
  if (phase.kind === "no-data") return phase.reason === "used-up" ? "資料已用完" : "還沒有行情資料";
  if (!session) return null;
  if (!session.done) return "今天還沒收盤";
  return canStartNextDay(challenge, session.dayNo) ? null : "先到檢討頁填完每筆交易的「是否照規則」";
}

function Progress({ challenge }: { challenge: Challenge }) {
  const session = useStore((s) => s.session);
  const phase = useStore((s) => s.phase);
  const startDay = useStore((s) => s.startDay);
  const rs = challenge.ruleSet;
  const profit = challenge.balance - rs.startBalance;
  const tradedDays = challenge.days.filter((d) => d.traded).length;
  const bestDay = challenge.days.length ? Math.max(...challenge.days.map((d) => d.pnl)) : null;
  const block = nextDayBlock({ challenge, session, phase });

  return (
    <section className="pn" aria-label="考核進度">
      <h3>
        {rs.name} · <span className="pill">進行中</span>
      </h3>
      <div className="row">
        <span className="k">已完成天數 · 有交易天數 / 最少</span>
        <span>
          {challenge.days.length} · {tradedDays} / {rs.minDays}
        </span>
      </div>
      <div className="row">
        <span className="k">餘額</span>
        <span>{fmtMoney(challenge.balance)}</span>
      </div>
      <div className="row">
        <span className="k">底線</span>
        <span>{fmtMoney(challenge.floor)}</span>
      </div>
      <div className="row">
        <span className="k">獲利 / 目標</span>
        <span>
          <span className={profit > 0 ? "up" : profit < 0 ? "down" : undefined}>{fmtSigned(profit)}</span> / {fmtMoney(rs.profitTarget)}
        </span>
      </div>
      <div className="meter" role="meter" aria-label="目標進度" aria-valuemin={0} aria-valuemax={rs.profitTarget} aria-valuenow={Math.max(0, profit)}>
        <i style={{ width: `${Math.min(100, Math.max(0, (profit / rs.profitTarget) * 100))}%` }} />
      </div>
      <div className="row">
        <span className="k">一致性（最佳單日佔總獲利）</span>
        <span>
          {rs.consistencyRatio === undefined ? "不限" : `${bestDay !== null && profit > 0 ? fmtPct(bestDay / profit) : "—"} / 上限 ${fmtPct(rs.consistencyRatio)}`}
        </span>
      </div>
      <DataHint />
      {block && phase.kind !== "no-data" && <p className="k setup-note">{block}</p>}
      <div className="btns">
        <button type="button" className="btn-primary" disabled={block !== null} onClick={() => void startDay()}>
          開始下一天
        </button>
      </div>
    </section>
  );
}

const STAT_LABELS: [keyof ReturnType<typeof fmtStats>, string][] = [
  ["count", "筆數"],
  ["winRate", "勝率"],
  ["avgWin", "平均賺"],
  ["avgLoss", "平均賠"],
  ["expectancy", "期望值（R）"],
  ["profitFactor", "獲利因子"],
  ["maxDrawdown", "最大回撤"],
  ["longestLosingStreak", "最長連敗"],
];

function Settlement({ challenge }: { challenge: Challenge }) {
  const newChallenge = useStore((s) => s.newChallenge);
  const rs = challenge.ruleSet;
  const passed = challenge.status === "passed";
  const profit = challenge.balance - rs.startBalance;
  const tradedDays = challenge.days.filter((d) => d.traded).length;
  const stats = fmtStats(computeStats(challenge.trades, rs.startBalance));

  return (
    <section className="pn" aria-label="結算報告">
      <h3>
        {rs.name} 結算 · <span className={`pill ${passed ? "is-pass" : "is-fail"}`}>{passed ? "通過" : "失敗"}</span>
      </h3>
      <p className={passed ? undefined : "fail"}>
        {passed
          ? `獲利 ${fmtMoney(profit)} 達成目標 ${fmtMoney(rs.profitTarget)}，有交易 ${tradedDays} 天（最少 ${rs.minDays} 天）。`
          : `權益觸及底線 ${fmtMoney(challenge.floor)}，考核結束。`}
      </p>
      <div className="row">
        <span className="k">最終餘額 · 獲利</span>
        <span>
          {fmtMoney(challenge.balance)} · <span className={profit > 0 ? "up" : profit < 0 ? "down" : undefined}>{fmtSigned(profit)}</span>
        </span>
      </div>
      <div className="row">
        <span className="k">天數</span>
        <span>{challenge.days.length}</span>
      </div>
      <table className="setup-stats">
        <tbody>
          {STAT_LABELS.map(([key, label]) => (
            <tr key={key}>
              <th scope="row">{label}</th>
              <td>{stats[key]}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="btns">
        <button type="button" className="btn-primary" onClick={newChallenge}>
          開新考核
        </button>
      </div>
    </section>
  );
}
