## 1. 骨架與資料服務

Blocked by: none
Size: medium

- [x] 1.1 安裝依賴（版本見 foundation-research.md）：vite、@vitejs/plugin-react、react、react-dom、zustand、lightweight-charts、@playwright/test、@testing-library/react、jsdom、@types/react、@types/react-dom。package.json 加上 `dev`、`build`、`e2e` 三個指令；tsconfig 加 `jsx: react-jsx` 和 DOM lib
- [x] 1.2 `src/ui/dev/dataPlugin.ts`：dev 專用的 `/data/*` middleware，讀 `DATA_DIR`（預設 `data`），擋路徑穿越；`vite.config.ts` 掛上這個 plugin 與 react plugin；`index.html` 與 `src/ui/main.tsx` 渲染一個空殼 App
- [x] 1.3 `src/ui/dev/dataPlugin.test.ts`：測 middleware；以及實際跑一次 `vite build` 到暫存目錄，確認產出裡沒有資料
- [x] 1.4 `e2e/fixtures/data/`：手寫 3 個非真實行情的日檔（每檔約 200 筆 tick），以及 `index.json`（含 date 欄位）。三檔的價格路徑相同，只有 id 和日期不同，所以 e2e 不受抽到哪一天影響。路徑要求：第一筆在 08:45:00；08:45–08:57 每分鐘都有 tick；之後有一段 10 分鐘以上沒有 tick；中間有足以打到停損和停利的走勢；最後一筆在 13:40 之後

## 2. 純邏輯 lib

Blocked by: 1
Size: medium

- [ ] 2.1 `src/ui/lib/playback.ts`：`advance(session, toMs)`、`nextBar(session, minutes)`
- [ ] 2.2 `src/ui/lib/orderPreview.ts`：`preview(session, {stopPts, qty?, target?})`
- [ ] 2.3 `src/ui/lib/reasons.ts`：照 design「介面約定」的對照表，把拒絕代碼對應到中文，未知代碼原樣回傳；另外加 `src/ui/lib/format.ts`，放金額、R 與 `fmtStats` 的格式化
- [ ] 2.4 `src/ui/lib/persist.ts`：`serialize(state)` 存檔時去掉 ticks；`restore(saved, dayFile)` 用日檔與 `sessionTicks` 接回 ticks
- [ ] 2.5 `src/ui/lib/clock.ts`：`clocks(t, instrument, date)`
- [ ] 2.6 `src/ui/lib/days.ts`：只從未用過的日子抽，抽完時回報
- [ ] 2.7 `src/ui/lib/review.ts`：`canStartNextDay(challenge, dayNo)`
- [ ] 2.8 `src/ui/lib/setup.ts`：依商品列出預設規則組；依練習長度設定 `flatTime`
- [ ] 2.9 以上各項的測試，測試名稱照 spec 的 Verify

## 3. Store 與資料讀取

Blocked by: 2
Size: large

- [ ] 3.1 `src/ui/data.ts`：fetch index 與日檔，回傳 loading、error、empty 狀態
- [ ] 3.2 `src/ui/store.ts`（Zustand）：settings、challenge、session、simMs、speed、playing、tab、timeframe、stopPts、targetMode、targetValue、qtyOverride、lastRejection、loadState，以及以下 action：startChallenge、startDay、play、pause、setSpeed、nextBar、place、flatten、moveStopToEntry、setTag、closeAndReview、newChallenge
- [ ] 3.3 用 `requestAnimationFrame` 推進播放。`session.done` 時停止播放；只有 `challenge.status === "active"` 時才切到檢討，失敗時留在交易頁。只有 store 負責切換分頁
- [ ] 3.4 每次狀態變動都存到 localStorage；載入時還原，並重新讀取日檔；重新整理後一律暫停
- [ ] 3.5 `src/ui/store.test.ts`：測下單流程、還原、收盤切換。challenge id 由 store 用 `crypto.randomUUID()` 產生；`import.meta.env.DEV` 時把 store 掛到 `window.__store`，給 e2e 讀取

## 4. 圖表元件

Blocked by: 1
Size: medium

- [ ] 4.1 `src/ui/components/Chart.tsx`：Lightweight Charts 5 的 K 線，支援 1 分／5 分、`update`／`setData`，時間軸只顯示 HH:MM，漲跌色依設定
- [ ] 4.2 進場、停損、停利 price line（實線、虛線、點線），加上帶編號的 markers
- [ ] 4.3 容器加 `data-bars`、`data-markers`、`data-lines` 測試屬性

## 5. 交易頁面板

Blocked by: 3, 4
Size: large

- [ ] 5.1 `TopBar`：規則組名稱、第 N 天、狀態 pill、警示標記、時鐘、播放／暫停、下一根、速度、1分／5分、分頁
- [ ] 5.2 `OrderPanel`：停損（必填）、停利模式、口數預填、試算、做多／做空、拒絕原因、停損太寬、持倉時停用、當日鎖定與失敗時換成說明
- [ ] 5.3 `PositionPanel`、`AccountPanel`（25% 警示）、`TradesTable`
- [ ] 5.4 `TradingPage`：組合以上元件與 Chart，處理空資料、載入中、載入失敗＋重試
- [ ] 5.5 元件測試，名稱照 spec 的 Verify。元件一律吃 props，不直接綁 store；store 只由 `TradingPage` 這類頁面元件接上

## 6. 考核頁

Blocked by: 3
Size: medium

- [ ] 6.1 `SetupPage`：選商品（MNQ 停用）、規則組欄位可編輯、個人風控、練習長度、漲跌色
- [ ] 6.2 進度：天數、餘額、底線、目標進度、一致性，以及「開始下一天」（受檢討 gate 控制，資料用完時顯示抓資料指令）
- [ ] 6.3 結算報告（通過或失敗、原因、統計），之後只能「開新考核」
- [ ] 6.4 元件測試

## 7. 檢討頁與統計頁

Blocked by: 3
Size: medium

- [ ] 7.1 `ReviewPage`：當日摘要、揭曉日期、每筆交易的標籤（策略、是否照規則、情緒、備註）、開始下一天的 gate
- [ ] 7.2 `StatsPage`：七個統計數字（null 顯示 —）、淨值曲線含底線（Lightweight Charts，容器加 `data-points` 屬性）、每日列表、空狀態
- [ ] 7.3 元件測試

## 8. 組裝與端到端

Blocked by: 4, 5, 6, 7
Size: large

- [ ] 8.1 `App.tsx`：分頁（跟隨 store 的 `tab`）、全域快捷鍵（在輸入框裡不觸發，Escape 離開輸入框）、`stop-required` 或 `bad-stop` 被拒時把焦點移到停損輸入框
- [ ] 8.2 照 `docs/ui-design/canon.html` 套用深色 tokens 與密度（實作前先讀 impeccable 的 `reference/craft-floor.md`）
- [ ] 8.3 `e2e/shell.e2e.ts`、`e2e/trading.e2e.ts`、`e2e/challenge.e2e.ts`、`e2e/review.e2e.ts`，測試名稱照 spec 的 Verify
- [ ] 8.4 截圖腳本 `e2e/screens.e2e.ts`：交易、檢討、統計、考核 4 張，寬度 1280，存到 `docs/practice-ui/screens/`，供使用者判斷 C8
- [ ] 8.5 `CLAUDE.md` 補上 `npm run dev` 與 `npm run e2e` 的用法
