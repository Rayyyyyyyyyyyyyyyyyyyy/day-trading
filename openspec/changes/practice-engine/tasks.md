## 1. 專案骨架與共用型別

Blocked by: none
Size: small

- [x] 1.1 建 `package.json`（`"type": "module"`，scripts `test: vitest run`、`typecheck: tsc --noEmit`，dev dependencies 只有 `typescript`、`vitest`）、`package-lock.json`、`tsconfig.json`（strict）
- [x] 1.2 建 `src/types.ts`：`Instrument`、`RuleSet`、`PersonalRules`、`Tick`、`Bar`、`Trade`、`DayRecord`、`Challenge`、`DayFile`、`IndexEntry`，欄位照 design.md「型別」一節
- [x] 1.3 建 `src/instruments.ts`：MTX、MNQ 兩個內建商品，數值照 design.md

## 2. 期交所下載腳本

Blocked by: none
Size: medium

- [x] 2.1 `scripts/fetch_taifex.py`（只用標準函式庫）：解析下載頁的 CSV zip 連結、下載、解壓、Big5 解碼、篩商品、去欄位空白、轉成 `[t, p, v]`
- [x] 2.2 合約選擇（日盤 tick 數最多的純月份合約）、日盤彙總、`flags`（`no-day-session`、`short-session`、`contract-change`）
- [x] 2.3 寫入 `data/days/<12 位 hex>.json` 與 `data/index.json`；只抓交易日早於今天（Asia/Taipei，`today` 可注入）的檔案；增量只抓缺的日期；解析失敗時先全部解析完再寫入，失敗則 exit 非 0 並印出檔名與行號、不動既有資料；CLI 參數 `--product`（預設 MTX）、`--data-dir`（預設 `data`）
- [x] 2.4 `scripts/test_fetch_taifex.py`：`FetchTaifexTest` 內每個 tick-download Scenario 一個測試，樣本在測試內手寫並以 Big5 編碼，下載函式以參數注入，不連網

## 3. feed

Blocked by: 1
Size: medium

- [x] 3.1 `src/feed/`：mulberry32 決定性 RNG、`pickDay`、`sessionTicks`（含 flat tick）、`buildBars`，時間一律是交易日 00:00 起的毫秒偏移
- [x] 3.2 `src/feed/*.test.ts`：每個 tick-feed Scenario 一個測試，測試名照 Verify 引號內字串

## 4. broker

Blocked by: 1
Size: medium

- [x] 4.1 `src/broker/`：`placeMarket`、`onTick`（先停損後停利、跳空停損）、`flatten`、`moveStopToEntry`，PnL 四捨五入到 0.01，R 用開倉時的 1R
- [x] 4.2 `src/broker/*.test.ts`：每個 order-broker Scenario 一個測試

## 5. rules 與內建規則組

Blocked by: 1
Size: medium

- [x] 5.1 `src/rules/`：`suggestQty`、`floorOf`、`evaluateTick`（breach、每日上限、25% 警示，EOD 與盤中兩種 peak）、`canPlace`、`closeDay`（EOD peak、底線、日紀錄、通過判定與還差多少）
- [x] 5.2 `src/rules/presets.ts`：Topstep 50K、Apex 50K EOD（每個欄位旁註 `// 未查證`）、小台 50K 練習，數值照 design.md 表格
- [x] 5.3 `src/rules/*.test.ts`：每個 challenge-rules Scenario 一個測試

## 6. stats

Blocked by: 1
Size: small

- [x] 6.1 `src/stats/`：`computeStats`、`equityCurve`（底線取每筆的 `floorAtExit`）
- [x] 6.2 `src/stats/*.test.ts`：每個 trade-stats Scenario 一個測試

## 7. 一個練習日的完整流程

Blocked by: 3, 4, 5, 6
Size: large

- [x] 7.1 `src/day/`：`createDay`、`step`、`act`，每個 tick 依 design.md 的順序跑 broker → rules → 收盤平倉，平倉時寫入 `floorAtExit`；`failed`/`passed` 拒絕新的一天
- [x] 7.2 `test/fixtures/scripted-day.json`：手寫 MTX 一日（含夜盤 tick 以驗證不播放），旁邊的測試檔以註解寫出每一筆的手算過程
- [x] 7.3 `test/*.test.ts`：每個 practice-day Scenario 一個測試
- [x] 7.4 `CLAUDE.md` 補上 `python3 scripts/fetch_taifex.py` 的用法一行；本機實跑一次下載，把天數與每檔筆數的輸出貼到整合 PR
