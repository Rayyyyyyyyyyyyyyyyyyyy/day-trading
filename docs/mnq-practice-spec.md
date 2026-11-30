# MNQ 當沖模擬練習器 Spec

Nov 27, 2026 · @U Have Chinese?

## 目標與範圍

做一個自用的網頁版當沖練習器：用模擬或歷史行情回放 MNQ（微型那斯達克期貨），套用 prop firm 考核規則，練習下單、停損和紀律，並自動統計績效。

### 要解決的問題

- 不花錢、不用等到深夜，就能大量練習當沖
- 在「考核規則」的壓力下練習，而不是無限重來的模擬盤
- 強迫養成「先設停損、先算口數」的習慣
- 累積足夠的交易樣本，算出自己的勝率、期望值、最長連敗

### 範圍內

- 單一商品：MNQ（1 點 = $2，最小跳動 0.25 點 = $0.50）
- 單一使用者、本機執行，資料存在瀏覽器
- 市價單、滿碼帶停損停利的 bracket 單、一鍵平倉
- 預設規則組：Topstep 50K（可調整）

### 不做（至少第一版不做）

- 不接真實券商、不下真單
- 不做即時行情
- 不做多商品、多帳戶
- 不做技術指標大全，只留練習必要的幾個
- 不做自動交易 / agent 下單

## 核心使用流程

一次練習 = 一個模擬交易日，多個交易日構成一次完整考核。

1. **開始考核**：選規則組（預設 Topstep 50K）、設定個人風控（每筆風險、每日上限、每日筆數）
2. **開始一個交易日**：系統產生或載入一天的行情，先顯示前一日與盤前 K 線，從美股開盤（台灣 22:30）開始播放
3. **播放行情**：可播放 / 暫停 / 單步 / 調速度，暫停時可以從容做決定
4. **下單**：先在下單面板填停損點數，系統自動算出建議口數與風險金額，再按做多或做空
5. **持倉中**：即時看未實現損益、距離虧損底線還有多少；觸及停損或停利自動出場，也可手動平倉
6. **觸發個人規則**：達到每日虧損上限或筆數上限時，鎖住下單按鈕直到下一個交易日
7. **收盤**：到設定的收盤時間強制平倉，依收盤餘額更新移動回撤底線
8. **當日檢討**：系統列出今天每筆交易，使用者為每筆填「進場理由」「是否照規則」等標籤
9. **考核結果**：達標且符合一致性 → 通過；觸碰底線 → 失敗。兩者都產生結算報告，可重新開始

## 功能需求

優先級：**P0** = MVP 必要，**P1** = 第二版，**P2** = 之後再說。

### 1. 行情來源

行情分三層：合成行情（隨時可練）→ 歷史資料回放（主力）→ 即時行情（之後再說）。

| 需求 | 優先 |
| --- | --- |
| 合成行情產生器：隨機遊走 + 波動率聚集 + 開盤時段波動放大，可用 seed 重現同一天 | P0 |
| 每根 1 分 K 內部由數個 tick 組成，逐 tick 播放，讓當前 K 線「長出來」 | P0 |
| 歷史資料下載腳本（Databento，規格見下方） | P1 |
| 載入歷史資料：讀腳本產出的檔案，或手動匯入 CSV（datetime, open, high, low, close, volume）；隨機抽一天、隱藏日期 | P1 |
| 歷史 1 分 K 拆成 tick：上漲 K 用 O→L→H→C、下跌 K 用 O→H→L→C 的路徑，中間加小幅隨機插值，讓回放也能逐 tick 播放 | P1 |
| 即時行情（Massive 或 Databento live），需要後端代理保護 API 金鑰 | P2 |
| 模擬重大數據事件：特定時間點的大跳動，訓練「數據前平倉」 | P2 |

#### 歷史資料下載腳本規格

腳本離線執行，把資料存成檔案；練習器只讀檔案、不持有 API 金鑰。

```
Python 腳本（Databento）→ MNQ 1 分 K → 每天一個檔案 + 索引檔 → 練習器載入回放
```

| 項目 | 規格 |
| --- | --- |
| 資料商 | Databento，dataset `GLBX.MDP3`（CME Globex），schema `ohlcv-1m` |
| 商品 | 預設 MNQ 連續合約，可改 NQ；連續合約的 symbology 寫法依 Databento 文件確認 |
| 金鑰 | 環境變數 `DATABENTO_API_KEY`，不寫進程式、不進 git |
| 費用控管 | 下載前先用 Databento 的費用預估 API 算金額，超過設定門檻（例如 $5）就停下來要求確認 |
| 時區 | UTC 轉成美東時間，存檔時保留時間戳 |
| 切成「交易日」 | 以 CME 交易日切分（美東 18:00 開始），完整保留夜盤，練習器再決定從哪個時間開始播放 |
| 異常日 | 轉倉日、提早收盤、資料不完整的日子標記出來，預設不抽 |
| 輸出 | `data/mnq/days/<隨機 id>.json`（一天一檔）+ `data/mnq/index.json` |
| 隱藏日期 | 檔名用隨機 id；真實日期只存在索引檔，練習器練完該日才揭曉 |
| 增量更新 | 再次執行只抓缺的日期 |

索引檔每天一筆：`{ id, date, open, high, low, close, rangePts, volume, flags }`，之後可用 rangePts 篩「波動大的日子」來練。

### 2. 圖表

| 需求 | 優先 |
| --- | --- |
| K 線圖，可切 1 分 / 5 分 K，自動縮放 Y 軸，右側價格軸 | P0 |
| 顏色切換：紅漲綠跌（台灣）/ 綠漲紅跌（美國） | P0 |
| 圖上標示：進場價、停損、停利水平線；每筆進出場的標記 | P0 |
| 開盤區間（前 15 分鐘高低點）、前一日高低收線 | P1 |
| 成交量、VWAP、一條均線 | P1 |
| 在圖上拖曳停損 / 停利線來改單 | P2 |

### 3. 播放控制

| 需求 | 優先 |
| --- | --- |
| 播放 / 暫停 / 下一根 K / 速度（0.25x – 8x） | P0 |
| 模擬時鐘顯示台灣時間與美東時間 | P0 |
| 快捷鍵：空白鍵播放、B 做多、S 做空、F 平倉、→ 下一根 | P0 |

### 4. 下單與部位

| 需求 | 優先 |
| --- | --- |
| 市價做多 / 做空，必帶停損（點數或價格）；停利可選，以 R 倍數或點數設定 | P0 |
| 下單前顯示：風險金額、1R、建議口數、距離虧損底線的剩餘空間 | P0 |
| 一鍵平倉；移動停損到成本價 | P0 |
| 成交模型：市價單加滑價（可設 tick 數）；停損以停損價再加滑價成交；同一 tick 內保守假設先停損 | P0 |
| 手續費（每口每邊，可設） | P0 |
| 限價單、加碼、分批出場 | P1 |

### 5. 考核規則引擎

| 需求 | 優先 |
| --- | --- |
| 規則組可設定：起始餘額、獲利目標、最大虧損、回撤類型（收盤 EOD / 盤中即時）、每日虧損上限、一致性比例、最少天數、口數上限、收盤強制平倉時間 | P0 |
| 預設規則組：Topstep 50K、Apex 50K EOD | P0 |
| 即時判定並顯示狀態：進行中 / 當日鎖定 / 通過 / 失敗 | P0 |
| 即將觸碰底線的警示（例如剩下 25%） | P0 |

### 6. 個人風控（比公司規則更嚴的自訂線）

| 需求 | 優先 |
| --- | --- |
| 每筆風險上限（$ 或帳戶 %）：超過時禁止下單或要求確認 | P0 |
| 個人每日虧損上限、每日最多筆數：達到就鎖單到下一天 | P0 |
| 連賠 N 筆強制冷靜（播放自動暫停 X 分鐘） | P1 |
| 違規紀錄：每次覆寫或繞過規則都記入日誌 | P1 |

### 7. 交易日誌與統計

| 需求 | 優先 |
| --- | --- |
| 每筆紀錄：時間、方向、口數、進出價、點數、$ 損益、R、出場原因（停損 / 停利 / 手動 / 收盤） | P0 |
| 使用者標籤：策略名稱、是否照規則、情緒、備註 | P0 |
| 統計：筆數、勝率、平均賺 / 賠、期望值（R）、獲利因子、最大回撤、最長連敗 | P0 |
| 淨值曲線（含虧損底線） | P0 |
| 依策略標籤、時段、是否照規則分組比較 | P1 |
| 蒙地卡羅：用自己的交易紀錄模擬考核通過率 | P1 |
| 匯出 CSV / JSON | P1 |

### 8. 設定與保存

| 需求 | 優先 |
| --- | --- |
| 所有狀態存在 localStorage（或 IndexedDB），重新整理不會不見 | P0 |
| 重新開始考核、清除資料 | P0 |
| 匯入 / 匯出整個帳戶狀態（換電腦用） | P1 |

## 規則與計算公式

所有金額以美元、MNQ 規格計算：每點 $2，tick = 0.25 點。side = +1（多）/ −1（空）。

### 成交與損益

- 市價單成交價 = 當前價 + side × 滑價 tick 數 × 0.25
- 停損成交價 = 停損價 − side × 滑價 tick 數 × 0.25（對使用者不利的方向）
- 停利以停利價成交，不加滑價
- 同一個 tick 內同時碰到停損和停利，算停損

```latex
\text{PnL} = (P_{exit} - P_{entry}) \times side \times 2 \times qty - 2 \times fee \times qty
```

### R 與部位大小

```latex
1R = |P_{entry} - P_{stop}| \times 2 \times qty
```

```latex
qty = \min\left(\left\lfloor \frac{\text{RiskBudget}}{\text{StopPts} \times 2} \right\rfloor,\ \text{MaxContracts}\right)
```

qty 算出 0 時，提示「停損太寬，這筆不該做」，不自動幫使用者改成 1 口。每筆的 R 倍數 = PnL ÷ 1R。

### 最大虧損底線（MLL）

- **EOD 類型**：底線只在每日收盤時更新，但盤中即時檢查是否跌破
- **盤中類型**：底線隨「含未實現損益的最高淨值」即時上移

```latex
\text{Floor} = \max(\text{Start} - \text{MLL},\ \text{PeakBalance} - \text{MLL})
```

- 失敗條件：淨值（已實現 + 未實現）≤ Floor → 強制平倉、考核失敗
- 底線是否在某個值鎖住不再上移（例如鎖在起始餘額），做成規則組的可設參數

### 每日虧損上限

- 當日損益（已實現 + 未實現）≤ −DLL → 強制平倉、鎖到下一個交易日，帳戶繼續
- 個人每日上限用同一個邏輯，取兩者較嚴的

### 通過條件

```latex
\text{Profit} \ge \text{Target} \quad \land \quad \frac{\text{BestDay}}{\text{Profit}} < \text{ConsistencyRatio} \quad \land \quad \text{Days} \ge \text{MinDays}
```

Topstep 50K 預設：Target = $3,000、ConsistencyRatio = 0.5、MinDays = 2。達到目標但不符一致性時，顯示「還需要再賺多少」：BestDay ÷ 0.5 − Profit。

### 統計

- 勝率 = 獲利筆數 ÷ 總筆數
- 期望值（R）= 平均 R 倍數
- 獲利因子 = 總獲利 ÷ |總虧損|
- 最大回撤 = 淨值曲線從高點到低點的最大距離
- 最長連敗 = 連續虧損筆數的最大值

### 合成行情產生器（初始參數，待用真實資料校正）

- 每個 tick 的報酬：r ∼ N(μ\_regime, σ\_t)，價格四捨五入到 0.25
- σ\_t = 基礎波動 × 時段係數 × 波動狀態
- 時段係數：開盤前 30 分鐘較高、午盤較低、收盤前略高
- 波動狀態用 GARCH(1,1) 讓波動「一陣一陣」
- 趨勢狀態（上漲 / 下跌 / 盤整）以馬可夫鏈隨機切換，控制 μ\_regime
- 一天的 seed 存下來，可以重玩同一天

## 資料模型與技術建議

### 資料模型

```ts
type RuleSet = {
  name: string;            // "Topstep 50K"
  startBalance: number;    // 50000
  profitTarget: number;    // 3000
  maxLoss: number;         // 2000
  drawdownType: "eod" | "intraday";
  floorLockAt?: number;    // 底線鎖定值，可空
  dailyLossLimit?: number; // 可空
  consistencyRatio?: number; // 0.5
  minDays: number;
  maxContracts: number;    // MNQ 口數
  flatTime: string;        // 強制平倉時間（美東）
};

type PersonalRules = {
  riskPerTrade: number;    // $
  dailyLossLimit: number;  // $
  maxTradesPerDay: number;
  cooldownAfterLosses?: number;
};

type Bar = { t: number; o: number; h: number; l: number; c: number; v: number };

type Trade = {
  id: string; day: number; side: 1 | -1; qty: number;
  entryTime: number; entry: number; stop: number; target?: number;
  exitTime?: number; exit?: number;
  exitReason?: "stop" | "target" | "manual" | "flat" | "breach";
  pnl?: number; r?: number;
  tags: { setup?: string; followedRules?: boolean; emotion?: string; note?: string };
};

type Challenge = {
  id: string; ruleSet: RuleSet; personal: PersonalRules;
  status: "active" | "passed" | "failed";
  days: { day: number; seed: number; pnl: number; eodBalance: number; locked: boolean }[];
  trades: Trade[];
  peakBalance: number; floor: number;
};
```

### 模組切分

| 模組 | 職責 | 備註 |
| --- | --- | --- |
| `feed` | 合成行情 / CSV 回放，輸出 tick 與 K 線 | 純函式、可用 seed 重現 |
| `broker` | 下單、成交、持倉、停損停利觸發 | 每個 tick 呼叫一次 |
| `rules` | 考核規則與個人風控判定 | 純函式，最需要單元測試 |
| `stats` | 統計與蒙地卡羅 | 純函式 |
| `store` | 狀態保存、匯入匯出 | localStorage / IndexedDB |
| `ui` | 圖表、面板、快捷鍵 | 只讀狀態、發出動作 |

`feed`、`broker`、`rules`、`stats` 不碰 DOM，交給 agent 實作時可以先寫測試再寫程式。

### 技術建議

- **前端**：Vite + TypeScript，React 或 Svelte 皆可；純前端、不需後端
- **圖表**：TradingView 開源的 Lightweight Charts（專為 K 線設計，支援價格線與標記）
- **狀態**：單一 store（Zustand 或 Svelte store），整個 Challenge 可序列化成 JSON
- **測試**：Vitest，重點測 `rules` 的邊界情況（剛好碰到底線、同 tick 停損停利、一致性剛好 50%）
- **部署**：本機 `npm run dev` 即可；要手機用再丟 GitHub Pages / Vercel

## 里程碑與待決問題

### 里程碑

1. **M1 核心引擎（無 UI）**：`feed`、`broker`、`rules`、`stats` 加單元測試。完成條件：用固定 seed 跑一個腳本化的交易日，損益與底線計算都符合手算
2. **M2 可練習的 MVP**：K 線圖、播放控制、下單面板、帳戶面板、交易列表、localStorage。完成條件：可以完整玩完一次 Topstep 50K 考核
3. **M3 檢討與統計**：交易標籤、統計面板、淨值曲線、分組比較、匯出
4. **M4 真實資料與進階**：Databento 下載腳本與歷史回放、開盤區間 / VWAP、蒙地卡羅通過率、連賠冷靜

### 待決問題

- [ ] 資料商先用 Databento；要抓幾年的資料？用費用預估確認金額後再決定（備案：FirstRate Data 一次買斷 CSV）
- [ ] Topstep 的底線是否在起始餘額鎖住不再上移？要對照官方最新規則確認
- [ ] 一個模擬交易日要多長：完整 22:30–05:00，還是只練開盤前 90 分鐘
- [ ] 要不要先只做桌機版，還是一開始就要手機可用
- [ ] 合成行情要多「像」真的？是否需要用真實資料校正波動參數
- [ ] 之後是否要讓 agent-flow 讀取交易日誌做自動檢討（影響日誌的匯出格式）
