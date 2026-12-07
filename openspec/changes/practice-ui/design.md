## Context

引擎是純函式，主要入口是 `createDay`、`step`、`act`，見 `docs/practice-ui/foundation.md`。UI 只負責讀狀態、發出動作，所有計算都交給引擎。版面、狀態與互動照 `docs/ui-design/brief.md`，構圖照 `docs/ui-design/canon.html`，產品原則照 `PRODUCT.md`。本機的 `data/` 只有小台（MTX）29 天的資料。

## Goals / Non-Goals

**Goals：**完成終點線 C1–C8，也就是在瀏覽器裡能完整練完一次考核。每個 Scenario 都要有自動化測試。

**Non-Goals：**手機版、淺色主題、限價單、加碼、分批出場、指標、違規紀錄、蒙地卡羅、匯出、MNQ 資料來源。另外，任何 build 產物都不能包含 `data/` 的內容。

## Decisions

### 分層

```
src/ui/
├── lib/          純函式，node 環境就能測：playback、orderPreview、reasons、persist、clock、days、review、setup
├── store.ts      Zustand：持有 challenge、session 與設定，呼叫引擎和 lib，負責保存
├── data.ts       fetch /data/index.json、/data/days/<id>.json
├── components/   各面板與頁面（測試加檔頭 // @vitest-environment jsdom）
├── App.tsx       分頁、快捷鍵、收盤後自動切到檢討
└── main.tsx
```

能抽成純函式的就放 `lib/`，元件只負責呈現。理由：用 vitest 測純函式最便宜，jsdom 只用在元件，Lightweight Charts 這類 canvas 交給 Playwright 測。

### 資料服務

在 `vite.config.ts` 寫一個 plugin，用 `configureServer` 把 `/data/*` 對應到環境變數 `DATA_DIR`（預設 `data`）底下的檔案，並擋掉 `..`（路徑穿越）。不使用 `publicDir`，因為 publicDir 的內容會被複製進 `dist`（見 `docs/practice-ui/foundation-research.md`）。Playwright 的 `webServer` 啟動 dev server，並帶 `DATA_DIR=e2e/fixtures/data`。

### 播放

`lib/playback.ts`：

- `advance(session, toMs)`：反覆呼叫 `step`，直到下一個 tick 的 `t > toMs` 或 `session.done`，收集途中的 events 一起回傳。
- `nextBar(session, minutes)`：前進到下一根 K 的邊界。

store 用 `requestAnimationFrame` 推進模擬時鐘，每一幀前進「實際經過毫秒 × 速度」，速度可選 0.25、0.5、1、2、4、8。暫停時模擬時鐘不動。模擬時鐘的起點是第一個 tick 的 `t`。

### 下單試算

`lib/orderPreview.ts` 的 `preview(session, {stopPts, qty?, target?})` 回傳以下欄位：

- `suggested`：`suggestQty(instrument, personal.riskPerTrade, stopPts, ruleSet.maxContracts)`
- `qty`：使用者有填就用填的值，否則用建議口數
- `risk`：`qty × perContractRisk`
- `oneR`
- `roomAfter`：目前的 equity − floor − risk

所有金額都直接用引擎函式算，UI 只負責格式化。

### 狀態以 session 為準

警示、鎖定、失敗、收盤都從當下的 session 推算，不依賴 events：

- `warn`：取 `evaluateTick(challenge, equity, dayPnl)` 的 `warn`
- `session.locked`
- `challenge.status`
- `session.done`

原因是 `act` 不回傳 events（`foundation.md`）。events 只拿來判斷「剛發生」，例如收盤後切到檢討頁。

### 保存

存在 localStorage，key 為 `day-trading:v1`，內容是 `{ settings, challenge, session（去掉 ticks）, simMs, dayId }`。重新整理時依 `dayId` 重新抓日檔，用 `sessionTicks` 算回 `ticks` 接上，從 `i` 繼續播。不存 tick 的原因是一天最多 46 萬筆，超過 localStorage 的容量。重新整理後一律呈暫停狀態。

### 抽日

`lib/days.ts`：先從 `index.json` 去掉這次考核已經用過的 `dayId`，再呼叫 `pickDay(rest, seed)`。seed 取 `hash(challenge.id) + dayNo`。沒有可抽的日子時，顯示「資料已用完，請執行 `python3 scripts/fetch_taifex.py`」。

### 商品與規則組

`index.json` 沒有商品欄位，現有資料全是 MTX，所以商品固定為 MTX，MNQ 選項停用並標示「尚無 MNQ 資料」。規則組的預設值依商品決定：MTX 用「小台 50K 練習」，MNQ 用 Topstep 50K 或 Apex 50K EOD。所有欄位（起始餘額、目標、最大虧損、回撤類型、每日上限、一致性、最少天數、口數上限）都可以在開新考核時修改。

### 練習長度

開新考核時選「完整日盤」或「開盤 90 分鐘」，存在該次考核的 `ruleSet.flatTime`：完整日盤時不設，沿用商品的收盤時間（MTX 為 13:40）；開盤 90 分鐘時設為 `sessionStart` 加 90 分鐘（MTX 為 10:15）。`createDay` 會優先用 `ruleSet.flatTime`（`src/day/index.ts:14`），所以不必改引擎。

### 圖表

Lightweight Charts 5 的寫法：

- 用 `addSeries(CandlestickSeries)` 建 K 線。
- 進場、停損、停利各用一條 price line：進場 `LineStyle.Solid`、停損 `LineStyle.Dashed`、停利 `LineStyle.Dotted`。
- 用 `createSeriesMarkers` 標出進出場位置，旁邊附交易編號。

時間軸：tick 的 `t` 是交易日 00:00 起算的毫秒數，換算成秒當作 UTCTimestamp 傳入。基準日固定是 1970-01-01，因為日期要對使用者隱藏。`timeFormatter` 和 `tickMarkFormatter` 只顯示 HH:MM。

更新方式：播放中只用 `update()` 更新最後一根 K。切換 1 分／5 分或重新整理時，用 `buildBars` 重算後 `setData`。

測試用屬性：容器上放 `data-bars`、`data-markers`、`data-lines`（例如 `entry,stop,target`），讓 Playwright 不必讀 canvas 就能斷言。

### 拒絕原因文案

`lib/reasons.ts` 把引擎所有拒絕原因對應成中文說明，涵蓋 broker、`canPlace`、`act`、`createDay` 的每個原因，未知原因顯示原始代碼。由單元測試逐一列舉，確保每個原因都有文案。

### 檢討

標籤存在 `trade.tags`，欄位有 `setup`、`followedRules: boolean`、`emotion`、`note`。`lib/review.ts` 的 `canStartNextDay(challenge, dayNo)` 只有在當天每一筆交易的 `followedRules` 都是 boolean 時才回 true。真實日期取自 `index.json` 中該 `dayId` 的 `date`，只在檢討頁顯示。

### 時鐘

`lib/clock.ts` 的 `clocks(t, instrument, date)` 回傳交易所時間。商品時區不是 Asia/Taipei 時，會多回一個台灣時間，換算要用真實日期才能處理日光節約時間，日期本身仍不顯示。MTX 只回一個時鐘。

### 顏色

漲跌顏色由設定控制，預設紅漲綠跌，同時套用到 K 線、損益數字與做多／做空按鈕。方向一律同時用 ▲▼ 或 +/− 表示，不只靠顏色區分。

### 測試

- `lib/` 和 store：vitest，node 環境。
- 元件：vitest 加 jsdom，加 `@testing-library/react`，每個檔案自己 `afterEach(cleanup)`（`globals` 預設是 false）。
- 端到端：Playwright 只跑 chromium，檔案在 `e2e/*.e2e.ts`，副檔名刻意不用 `.test`／`.spec`，避免被 vitest 收進去。
- Verify 指令：
  - 單元與元件：`node scripts/vtest.mjs <路徑> "<名稱>"`。
  - 端到端：`node_modules/.bin/playwright test <檔案> -g "<名稱>"`，沒對到任何測試時 exit 1。
- fixtures：`e2e/fixtures/data/` 放 3 個手寫日檔（每檔約 200 筆 tick），加上 `index.json`。這些都不是真實行情。

### 介面約定（各組共用，實作不得各自發明）

**拒絕代碼對照**（`lib/reasons.ts`）：

| 代碼 | 中文 |
|---|---|
| `stop-required` | 停損必填 |
| `bad-stop` | 停損價位不正確 |
| `position-open` | 已有部位，先平倉 |
| `bad-qty` | 口數必須是正整數 |
| `bad-target` | 停利設定不正確 |
| `day-locked` | 今日已鎖定 |
| `trades-limit` | 已達今日筆數上限 |
| `max-contracts` | 超過口數上限 |
| `risk-over-limit` | 超過每筆風險上限 |
| `day-closed` | 今日已收盤 |
| `challenge-closed` | 考核已結束 |
| `no-tick` | 尚未開始播放 |
| `no-ticks` | 這天沒有盤中資料 |
| `stop-too-wide` | 停損太寬 |

停損類代碼是 `stop-required`、`bad-stop`，這兩種被拒時焦點要移到停損輸入框。

**型別與函式簽名**：

- `ruleSet.flatTime` 是 `"HH:MM"` 字串，例如 `"10:15"`；完整日盤時這個 key 直接省略。
- `presetsFor(symbol)` 回傳 `RuleSet[]`，測試只比對 `name`。
- `clocks(t, instrument, date)` 回傳 `{ exchange: "HH:MM:SS", taiwan: "HH:MM:SS" | null }`，MTX 的 `taiwan` 為 `null`。
- `nextBar`：逐筆 step，直到第一筆所屬 K 線（從 session 開盤起算）晚於目前這筆 tick 的 K 線為止，該筆也要 step；`simMs` 設為該筆的 `t`。
- 已用過的日子 = `challenge.days[].dayId` 加上目前的 `session.dayId`，不另外存。`pickDay` 抽不到時回傳 `null`。
- `persist`：`serialize(state)`、`restore(saved, dayFile)`。

**格式化**（`lib/format.ts`）：

- 金額：千分位，最多 2 位小數。
- R、獲利因子：2 位小數。
- 勝率：百分比，1 位小數。
- 方向：正數前加 `▲ +`，負數前加 `▼ −`。
- null 一律顯示 `—`。
- `fmtStats` 由統計頁和統計頁的測試共用。

**分頁與焦點**：

- 只有 store 會改 `tab`。
- 收盤後，`challenge.status` 不是 `"failed"` 就切到檢討頁（含最後一天通過，當天交易仍要檢討）；失敗時留在交易頁，並顯示結算連結。
- `Escape` 會離開輸入框。

**測試屬性**：

- `data-bars="<數字>"`
- `data-markers="<數字>"`
- `data-lines="entry,stop,target"`，沒有線時為空字串
- 統計圖用 `data-points="equity:<n>,floor:<n>"`

**可存取名稱**（e2e 用 `getByRole` 或 `getByLabel` 取元素）：

- 按鈕：播放／暫停、下一根、做多、做空、平倉、停損移到成本、1分、5分、收盤並檢討、開始下一天、開新考核、重試、開始考核
- 選單：速度
- 欄位：停損（點）、停利、口數、策略、情緒、備註
- 單選：是否照規則（是／否）
- 分頁：交易、檢討、統計、考核

**測試接點**：

- 元件一律吃 props。
- store 只在 `import.meta.env.DEV` 時掛到 `window.__store`。
- challenge id 由 `crypto.randomUUID()` 產生。
- 3 個 fixture 日的價格路徑相同，所以 e2e 不受抽到哪一天影響。

## Risks / Trade-offs

- [1x 速度播完整日盤要 5 小時] → 提供 0.25x–8x 與單步；也可以只練開盤 90 分鐘。
- [日檔最大約 46 萬筆，載入較慢] → 載入時顯示 skeleton；`sessionTicks` 只取盤中的 tick。
- [jsdom 31 要求 node ^22.22.2，本機是 22.16.0，會出現 EBADENGINE 警告] → 研究實測可正常執行；CI 用 node 22 最新版。
- [Lightweight Charts 無法在 jsdom 中測試] → 圖表行為只用 Playwright 驗證，靠 `data-*` 測試屬性。
- [`canon.html` 只畫了交易頁的第一屏] → 其他分頁沿用同一組顏色、字級與密度；最後由使用者看截圖判斷（終點線 C8）。

## Open Questions

（無）
