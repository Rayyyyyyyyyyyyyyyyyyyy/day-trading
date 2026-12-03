# day-trading

當沖練習器：歷史 tick 回放 + 考核規則引擎。規格 `docs/mnq-practice-spec.md`，目前的 OpenSpec change 在 `openspec/changes/`。

## Verify

- `npm test`：引擎單元測試（`src/feed`、`src/broker`、`src/rules`、`src/stats`、`test/`）
- `npm run typecheck`：型別檢查
- `python3 -m unittest discover -s scripts`：下載腳本測試（只用標準函式庫）

- `npm run build`：前端建置（產出不得含 `data/`）
- `node_modules/.bin/playwright test`：UI 端到端（headless chromium、只連 localhost，資料用 `e2e/fixtures/data/`）

## 資料

- `python3 scripts/fetch_taifex.py`：下載期交所近 30 個交易日的 tick（預設 MTX，`--product` 可改），存到 `data/`，只抓今天以前、尚未下載的交易日。

## Rules

- 期交所等資料商的原始資料只存本機 `data/`（已 gitignore），不進 git：repo 是公開的，期交所條款禁止未經授權重製散布。測試樣本一律手寫、同格式、非真實行情。
- 引擎（`feed`/`broker`/`rules`/`stats`）是純函式，不碰 DOM、不讀時鐘、不用 `Math.random`；隨機性一律由 seed 傳入。
- 價格一律是跳動單位的整數倍；每筆 PnL 四捨五入到 0.01；商品規格（每點價值、跳動單位、手續費、時段）由參數傳入，不寫死。
- UI 只讀狀態、發出動作；金額與規則判定一律呼叫引擎函式，不在元件裡重算。
- dev server 用 `DATA_DIR` 提供 `/data/*`；不要把 `data/` 設成 `publicDir`（build 會把資料複製進 `dist`）。
- e2e 測試檔叫 `e2e/*.e2e.ts`（避開 vitest 的 `*.test`/`*.spec`）；元件測試檔頭加 `// @vitest-environment jsdom` 並 `afterEach(cleanup)`。UI Scenario 的 Verify 用 `node_modules/.bin/playwright test <檔> -g "<名稱>"`。
- 每個 OpenSpec Scenario 的 Verify 用 `node scripts/vtest.mjs <路徑> "<測試名>"`：vitest 的 `-t` 沒對到測試也會 exit 0，這個包裝在沒有測試通過時 exit 1。
