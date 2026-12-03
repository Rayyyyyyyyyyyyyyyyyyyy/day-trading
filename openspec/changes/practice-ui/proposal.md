## Why

引擎（M1）已經合併，但目前只能透過程式呼叫，沒辦法真的拿來練習。M2 要做出可以練習的介面：在瀏覽器裡播放一個隱藏日期的真實交易日，必帶停損下單，受考核規則約束，收盤後檢討，連續多天直到通過或失敗（`docs/practice-ui/discussion.md` 終點線 C1–C8）。

## What Changes

- 新增前端：Vite 8 + React 19 + Zustand 5 + Lightweight Charts 5（版本與相容性見 `docs/practice-ui/foundation-research.md`）。只做桌機，深色主題。版面照 `docs/ui-design/canon.html`。
- dev server 提供本機 `data/`（`index.json`、`days/*.json`）。只在 dev 階段提供，`vite build` 的產出不含資料。測試改用 `e2e/fixtures/data/` 下手寫、非真實行情的日檔。
- 四個分頁：
  - **交易**：K 線、播放控制、下單、部位、帳戶與規則、今日交易。
  - **檢討**：揭曉日期、為交易貼標籤，「是否照規則」必填，填完才能進下一天。
  - **統計**：七個統計數字、含底線的淨值曲線。
  - **考核**：設定規則組與個人風控、練習長度、紅漲綠跌設定；顯示目前進度；考核結束後出結算，之後只能開新考核。
- 快捷鍵：空白鍵播放／暫停、B 做多、S 做空、F 平倉、→ 下一根 K。在輸入框裡打字時不觸發。
- 狀態存在 localStorage，不含 tick；重新整理後依 `dayId` 重新讀取當天日檔，回到同一個 tick。
- 新增 Playwright 端到端測試（headless、只連 localhost），CI 安裝 chromium 並執行。
- `CLAUDE.md` 補上 UI 的 Verify 指令與規則。

## Capabilities

### New Capabilities

- `app-shell`：資料讀取、空資料與載入狀態、分頁、localStorage 保存與還原、快捷鍵。
- `trading-screen`：交易分頁上的 K 線、播放、下單試算與下單、部位、帳戶與規則、今日交易，以及各種狀態的呈現。
- `challenge-setup`：考核分頁，包含開新考核、進度、開始下一天、結算。
- `day-review`：檢討分頁，包含揭曉日期、交易標籤，以及進下一天前的強制檢討。
- `stats-page`：統計分頁，包含統計數字、淨值曲線、每日列表。

### Modified Capabilities

（無，引擎的規格不變）

## Impact

- 新增：`index.html`、`vite.config.ts`、`playwright.config.ts`、`src/ui/**`、`e2e/**`。
- 修改：`package.json`（依賴與指令）、`tsconfig.json`（`jsx`、DOM lib，`include` 加 `src/ui`）、`.github/workflows/ci.yml`（安裝 chromium、執行 e2e）、`CLAUDE.md`、`.agent-flow/config`（保護 `playwright.config.ts`）。
- 引擎 `src/{feed,broker,rules,stats,day}` 不改。
- 不在範圍內的項目：手機版、淺色主題、限價單、加碼、指標、違規紀錄、MNQ 資料來源。目前只有小台資料，MNQ 在介面上顯示為「尚無資料」。
