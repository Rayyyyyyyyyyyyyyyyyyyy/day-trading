## Context

Repo 是空的（只有規格與 OpenSpec 工具）。資料來源、商品、規則與公式的取捨記在 `docs/practice-engine/discussion.md` 的 Decisions，事實與來源在 `docs/practice-engine/foundation.md`。這個 change 只做引擎與下載腳本，下一個 change 接 UI，所以模組間的介面要在這裡定死。

## Goals / Non-Goals

**Goals:**
- 下載腳本只用 Python 標準函式庫，測試不連網。
- 引擎是純函式：輸入狀態與 tick，輸出新狀態與事件；不讀時鐘、不用 `Math.random`、不碰 DOM。
- 每個 Scenario 都是一個具名測試，以 `node scripts/vtest.mjs <路徑> "<測試名>"` 或 `python3 -m unittest <測試 id>` 驗證。

**Non-Goals:**
- UI、狀態保存、合成行情、1 分 K 拆 tick、限價單、加碼與分批出場、標籤與分組統計、蒙地卡羅、匯出。

## Decisions

### 專案與測試
- Vite + TypeScript + Vitest（spec 建議）；只裝 dev dependencies：`typescript`、`vitest`。`npm test` = `vitest run`。
- Vitest 的 `-t` 沒對到任何測試時 exit 0（2026-11-30 實測 vitest 5.1.2），所以 Verify 一律經 `scripts/vtest.mjs`：沒有測試通過、或有測試失敗都 exit 1。替代方案「一個 Scenario 一個測試檔」檔案太碎，不採用。
- 測試名稱 = Scenario 的 Verify 裡引號內的字串，實作時照抄。

### 資料檔格式（腳本與 `feed` 的介面）
- 下載頁 `https://www.taifex.com.tw/cht/3/dlFutPrevious30DaysSalesData`；連結以 regex `Dailydownload/DailydownloadCSV/Daily_(\d{4})_(\d{2})_(\d{2})\.zip` 取出，完整 URL = `https://www.taifex.com.tw/file/taifex/` + 相對路徑；檔名日期 = 交易日。只下載交易日早於今天（Asia/Taipei）的檔案：當天的檔案在收盤前只有夜盤（2026-11-30 09:47 實測），收盤後何時補齊未知，抓了會被當成 `no-day-session` 寫進索引、之後不再重抓。
- CSV：Big5，表頭 `成交日期,商品代號,到期月份(週別),成交時間,成交價格,成交數量(B+S),近月價格,遠月價格,開盤集合競價`；欄位右側補空白；`成交日期` 為 `YYYYMMDD`、`成交時間` 為 `HHMMSS`（見 foundation.md）。
- `data/days/<id>.json`：`{ "id": string, "symbol": "MTX", "contract": "202612", "ticks": [[t, p, v], ...] }`。`t` = 該筆距「交易日 00:00（交易所當地時間）」的毫秒數，成交日期早於交易日的夜盤 tick 為負值；檔案不含任何日期或 epoch。`p` 為成交價；`v` 為「成交數量(B+S)」原值，不換算。ticks 依原檔順序保存，含夜盤與日盤。
- `data/index.json`：`[{ "id", "date": "YYYY-MM-DD", "contract", "open", "high", "low", "close", "rangePts", "volume", "flags": [] }]`，依日期排序；open/high/low/close/rangePts/volume 只算日盤 08:45:00–13:45:00（含兩端），無日盤時為 `null`。
- `id`：12 個十六進位字元的隨機字串（`secrets.token_hex(6)`，測試可注入）。
- 合約選擇：只考慮到期月份欄為 6 位數字的月份合約，取日盤 tick 數最多者；無日盤時取總 tick 數最多者。
- `flags`：`no-day-session`（日盤沒有 tick）、`short-session`（日盤最後一筆早於 13:40:00，如結算日 13:30 收盤）、`contract-change`（與索引中日期最近的前一天合約不同）；每次執行對整個索引重算。

### 商品與規則組
- `Instrument = { symbol, currency, pointValue, tickSize, feePerSide, slippageTicks, timeZone, sessionStart, flatTime }`。內建：MTX `{ TWD, 50, 1, 50, 1, "Asia/Taipei", "08:45", "13:40" }`；MNQ `{ USD, 2, 0.25, 0.5, 1, "America/New_York", "09:30", "16:10" }`。手續費為 assumption，可設。
- `RuleSet` 照 spec 資料模型；`flatTime` 若有則覆寫商品的 flatTime。內建規則組（來源 `docs/research/prop-firm-rules.md`；Apex 全部標 `// 未查證`）：

  | 欄位 | Topstep 50K | Apex 50K EOD | 小台 50K 練習 |
  |---|---|---|---|
  | startBalance | 50000 | 50000 | 1250000 |
  | profitTarget | 3000 | 3000 | 75000 |
  | maxLoss | 2000 | 2000 | 50000 |
  | drawdownType | eod | eod | eod |
  | floorLockAt | 50000 | （無） | 1250000 |
  | dailyLossLimit | 1000 | 1000 | 25000 |
  | consistencyRatio | 0.55 | （無） | 0.55 |
  | minDays | 2 | 1 | 2 |
  | maxContracts | 50 | 60 | 50 |
  | flatTime | （用商品的） | （用商品的） | （用商品的） |
- 一致性：通過需 profit ≥ target 且 bestDay < ratio × profit（嚴格小於，對應 Topstep「best day must stay below 55%」），且有成交的天數 ≥ minDays。
- 金額：每筆交易的 PnL 四捨五入到 0.01；價格都是跳動的整數倍，價差運算不另做處理。

### 型別（`src/types.ts`，第 1 組定死，之後各組不改）
- `Tick = { t: number; p: number; v: number }`（t 為交易日 00:00 起的毫秒，見上）；`Bar = { t, o, h, l, c, v }`。
- `Instrument`、`RuleSet`、`PersonalRules` 見上與 spec 資料模型；`PersonalRules = { riskPerTrade, dailyLossLimit, maxTradesPerDay }`。
- `Trade = { id, day, side: 1 | -1, qty, entryTime, entry, stop, initialStop, target?, risk1R, exitTime?, exit?, exitReason?: "stop" | "target" | "manual" | "flat" | "breach" | "daily-limit", pnl?, r?, floorAtExit?, tags: {} }`；`day` 為第幾個練習日（從 1 起）。
- `DayRecord = { day, dayId, pnl, eodBalance, locked, traded }`。
- `Challenge = { id, ruleSet, personal, instrument, status: "active" | "passed" | "failed", balance, peakBalance, floor, days: DayRecord[], trades: Trade[] }`。
- 「未實現損益」= (p − entry) × side × pointValue × qty，不預扣手續費與出場滑價；equity = balance + 未實現；day PnL = 當日已實現（含手續費）+ 未實現。
- R 與比率不四捨五入，測試以 `toBeCloseTo(x, 6)` 比較；金額四捨五入到 0.01 後以 `toBe` 比較。

### 模組介面
- `feed`：`mulberry32(seed) → () => number`；`pickDay(index, seed, exclude?) → string | null`；`sessionTicks(day, instrument) → Tick[]`；`buildBars(ticks, minutes, sessionStartMs) → Bar[]`。`sessionStart`/`flatTime` 為 `"HH:MM"`，換成當日毫秒偏移比較。
- `broker`：狀態 `BrokerState = { position: Trade | null }`。`placeMarket(state, order, tick, instrument) → { state, trade } | { state, rejected: reason }`，`order = { side, qty, stop: { pts } | { price }, target?: { pts } | { r } }`；`onTick(state, tick, instrument) → { state, closed: Trade | null }`；`flatten(state, tick, instrument, reason) → { state, closed }`；`moveStopToEntry(state) → state`。
- `rules`：`suggestQty(instrument, riskBudget, stopPts, maxContracts) → { qty, perContractRisk, reason?: "stop-too-wide" }`；`floorOf(ruleSet, peak) → number`；`evaluateTick(challenge, equity, dayPnl) → { breach, dailyLimit, room, warn, peak }`（intraday 類型回傳更新後的 peak，eod 原值）；`canPlace(challenge, dayState, instrument, { qty, stopPts }) → { ok: true } | { ok: false, reason }`，`dayState = { locked, tradesOpened }`；`closeDay(challenge, record) → { challenge, needMore: number | null }`（needMore 只在 profit ≥ target 但一致性不過時有值）。
- `stats`：`computeStats(trades, startBalance)`、`equityCurve(trades, startBalance)`。
- `day`：`createDay(challenge, dayFile, instrument) → session | { rejected }`；`step(session) → { session, events }`，`events` 為 `{ type: "exit", trade } | { type: "breach" } | { type: "daily-limit" } | { type: "warn", room } | { type: "day-closed", record, needMore }`；`act(session, action) → { session, rejected? }`。之後的 UI 只呼叫這三個。

### 成交細節
- 停損點數須 > 0 且為 tickSize 整數倍，停損價須在虧損側，否則拒絕 `bad-stop`。停利跳空越過時仍以停利價成交（保守，刻意不對稱）。
- 停損觸發：多單 `p ≤ stop`，成交價 = `min(stop, p) − slippage`；空單對稱。停利觸發：多單 `p ≥ target`，以 target 成交。同一 tick 先檢查停損。
- 1R = `|entry − stop| × pointValue × qty`，entry 為含滑價的成交價；`target: { r }` 的價格 = entry + side × r × |entry − stop|，再往不利方向取到跳動整數倍。
- 每個 tick 的順序：broker（停損、停利）→ rules（先 breach、再每日上限；已無倉也照樣判定）→ flat tick 或最後一筆時收盤平倉 → `closeDay`。收盤平倉後若 balance ≤ floor，先判 `failed` 再 `closeDay`。`act` 手動平倉後用同一個 tick 再跑一次 rules（breach → 收盤；每日上限 → 鎖當日）；`act` 不回事件，UI 看 `session.done`、`session.locked`、`challenge.status`。
- 下單驗證：qty 須為正整數（`bad-qty`）；`target {pts}` 須 > 0 且為跳動單位倍數、`target {r}` 須 > 0（`bad-target`）。
- breach / 每日上限 / 收盤平倉：以當下 tick 價 ∓ 滑價成交，出場原因分別為 `breach`、`daily-limit`、`flat`。spec 的 `exitReason` 型別加上 `daily-limit`。
- 個人每筆風險超過上限：下單被拒，原因 `risk-over-limit`（「要求確認後覆寫」屬於 P1 違規紀錄，UI 階段再做）。
- MinDays 的「天」= 至少成交一筆的交易日（assumption，Topstep 未查證）。

## Risks / Trade-offs

- [期交所只給近 30 個交易日] → 腳本增量更新，使用者定期執行即可累積；要多年資料時另加來源。
- [期交所改版下載頁或檔案格式] → 腳本解析失敗時印出哪一行、哪一欄不符並 exit 非 0，不寫入半套檔案。
- [「成交數量(B+S)」語意未確認] → 原值保存不換算，只影響成交量顯示。
- [Apex 規則組數值未逐字查證] → 規則組內標註，使用者可在設定中改。
- [repo 公開而期交所條款禁止重製散布] → `data/` gitignore，測試樣本手寫。

## Open Questions

- 練習一天的時長預設整個日盤；夜盤練習等 UI 階段再看需求。
