# practice-ui - discussion

## Original words

> ui 設計用skill處理

（2026-11-30，引擎 review 期間）

> 先設計uiux

> 你開看看 impeccable

> 開始

（2026-11-30。設計過程的選擇：只做桌機；Vite + React；練習長度「都要，可選」；視覺方向「標準看盤軟體」，在 impeccable 選擇頁再次確認；對標「券商下單軟體、TradingView、XQ 全球贏家」；檢討強制填「是否照規則」；只做深色；MNQ 兩個時鐘都顯示。結果見 `PRODUCT.md`、`docs/ui-design/brief.md`、`docs/ui-design/canon.html`。）

## Finish line

規格 M2「可練習的 MVP」：K 線圖、播放控制、下單面板、帳戶面板、交易列表、localStorage，完成條件「可以完整玩完一次考核」（`docs/mnq-practice-spec.md` 里程碑 2）。版面與狀態依 `docs/ui-design/brief.md`。

- C1 在瀏覽器裡完整走完一次考核：開始考核 → 播放一天、下單、平倉、收盤 → 檢討 → 下一天，一直到通過或失敗，結算後只能開新考核。
  evidence：Playwright（headless、只連 localhost、手寫的非真實行情日檔）端到端測試通過。
- C2 交易頁包含以下部分：
  - K 線，可切 1 分或 5 分。
  - 播放控制：播放／暫停、下一根、0.25x–8x。
  - 下單面板：停損必填，顯示建議口數、風險、1R、下單後距底線。
  - 部位：平倉、停損移到成本。
  - 帳戶與規則：距底線、當日對上限、筆數、目標。
  - 今日交易表。
  - 圖上畫出進場／停損／停利線，以及進出場標記。

  evidence：元件測試與端到端測試，金額與引擎算出的值相同。
- C3 brief 第 5 節的狀態都有對應畫面：
  - 沒有資料
  - 載入中
  - 持倉時不能再下單
  - 剩 25% 警示
  - 當日鎖定
  - 失敗
  - 下單被拒時寫出中文原因
  - 收盤後切到檢討

  evidence：測試。
- C4 快捷鍵：空白鍵播放／暫停，B 做多，S 做空，F 平倉，→ 下一根。在輸入框裡打字不會觸發。
  evidence：端到端測試。
- C5 檢討頁：揭曉真實日期；每筆交易填標籤；「是否照規則」每筆都要填，才能開始下一天。
  evidence：端到端測試。
- C6 統計頁：七個統計數字，加上含底線的淨值曲線。
  evidence：元件測試，數值等於 `computeStats` 與 `equityCurve` 的結果。
- C7 重新整理頁面後，狀態不會遺失，回到同一個 tick。
  evidence：端到端測試，重新載入後比對狀態。
- C8 畫面的配置、配色與密度和 `docs/ui-design/canon.html` 一致。
  evidence：user judges，截圖附在 PR 上，最多 5 張、寬度不超過 1280。

## Authorizations

- 瀏覽器：使用者的全域規則已允許「腳本化的無頭瀏覽器（如 Playwright test）只連 localhost，不用使用者的 profile 或 cookie」，用斷言與截圖驗證 UI。此外的瀏覽器使用要先問。

## Decisions

- 2026-11-30 agent: 歸類為 direction（終點為規格的 M2）。impeccable 的 shape 流程（訪談、方向選擇、brief 確認）就是 explore；使用者看完 brief 與選擇頁後回「開始」，視為進入 propose。
- 2026-11-30 agent: Ruling: 商品固定 MTX，MNQ 在介面上停用並標「尚無 MNQ 資料」 - `index.json` 沒有商品欄位，本機只有小台資料 - 若錯：之後加 MNQ 資料來源時再開放。
- 2026-11-30 agent: Ruling: localStorage 不存 tick，重新整理時依 `dayId` 重新讀日檔 - 一天最多 46 萬筆，超過 localStorage 容量 - 若錯：改用 IndexedDB。
- 2026-11-30 agent: Ruling: 練習長度存在該次考核的 `ruleSet.flatTime`（90 分鐘 = 開盤 + 90 分）- `createDay` 優先用它（`src/day/index.ts:14`），不必改引擎 - 若錯：一個函式。
- 2026-11-30 agent: Ruling: 元件測試用 jsdom，不用 happy-dom - 研究只實測過 jsdom；jsdom 31 要求 node ^22.22.2，本機 22.16.0 會出 EBADENGINE 警告但能跑 - 若錯：改一行檔頭。
- 2026-11-30 agent: Ruling: 圖表用 `data-bars`／`data-markers`／`data-lines` 測試屬性讓 Playwright 斷言，不比對 canvas 像素；不做 `toHaveScreenshot` baseline - baseline 要在 CI 環境產生，C8 改由使用者看截圖判斷 - 若錯：之後補 baseline。
- 2026-11-30 agent: Ruling: e2e 的 webServer 跑 vite dev server（`DATA_DIR=e2e/fixtures/data`），不用 `vite preview` - 資料 middleware 只在 dev 存在 - 若錯：改設定檔。
- 2026-11-30 agent: Ruling: `playwright.config.ts` 在 Plan PR 寫好並用 `protect:` 鎖住；e2e 的 Verify 指令直接呼叫 `node_modules/.bin/playwright test <檔> -g "<名稱>"`，沒對到測試會 exit 1 - 鎖住設定檔，Verify 才不會被實作改掉 - 若錯：新 Plan PR。
- 2026-11-30 agent: skills.md 加上 impeccable 的 craft-floor 用於 UI 實作，對應使用者說的「ui 設計用skill處理」；CLAUDE.md 補上 UI 的 Verify 指令與規則。
- 2026-11-30 agent: propose 自答：任務分成 8 組（骨架 → lib → store → 圖表 → 交易頁面板 → 考核頁 → 檢討頁與統計頁 → 組裝與端到端）；43 條 Verify 在未實作的 tree 上全部 FAIL，失敗原因是找不到測試或缺 playwright。

- 2026-11-30 agent: guess check（sonnet，只讀 change）找出 11 個可能要猜的地方，都已補進 design.md 的「介面約定」、tasks 和 spec：快捷鍵測試要先填停損並用 Escape 離開輸入框；store 加 `tab`／`timeframe`，只有 active 狀態才切到檢討；`nextBar` 的落點；`data-*` 的格式；已用日子由 `challenge.days` 推得；3 個 fixture 日的價格路徑相同；元件吃 props、`window.__store` 只在 DEV 掛；拒絕代碼對照表；`flatTime`／`clocks`／presets 的型別；`fmtStats`；可存取名稱清單。

## Open questions
