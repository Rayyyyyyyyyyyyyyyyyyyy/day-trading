# practice-ui 基礎技術調查

調查日期 2026-11-30。「指令」類出處是在 scratchpad 暫存專案實測（vite 8.4.0 / vitest 5.1.2 / typescript 7.0.2 / node v22.16.0），沒有改 repo。

## 1. 最新穩定版與相容性（`npm view <pkg> version peerDependencies engines`）

- vite 最新 8.4.0；engines node `^20.19.0 || >=22.12.0`。出處：`npm view vite version engines`
- vitest 5.1.2 的 peer `vite: ^6.4.0 || ^7.0.0 || ^8.0.0`（非 optional），所以 vite 8.4.0 相容。出處：`npm view vitest peerDependencies peerDependenciesMeta.vite`
- vitest 5.1.2 engines node `^22.12.0 || ^24.0.0 || >=26.0.0`。出處：`npm view vitest engines`
- repo 的 node_modules 已有 vite 8.4.0（vitest 帶進來的）。出處：`grep '"version"' node_modules/vite/package.json` → `"version": "8.4.0"`
- @vitejs/plugin-react 最新 6.3.0；peer `vite: ^8.0.0`；`@rolldown/plugin-babel`、`babel-plugin-react-compiler`、`oxc-transform-react` 皆 optional。出處：`npm view @vitejs/plugin-react version peerDependencies peerDependenciesMeta`
- react 與 react-dom 最新 19.3.1；react-dom peer `react: ^19.3.1`，兩者版本要一致。出處：`npm view react-dom peerDependencies`
- @types/react 最新 19.3.3；@types/react-dom 最新 19.3.0，peer `@types/react: ^19.3.0`。出處：`npm view @types/react version`、`npm view @types/react-dom version peerDependencies`
- zustand 最新 5.1.0；peer react `>=18`、@types/react、immer、use-sync-external-store 全部 optional，不需另裝。出處：`npm view zustand version peerDependencies peerDependenciesMeta`
- lightweight-charts 最新 5.3.0（dist-tag 輸出為純字串 `"5.3.0"`），沒有 peerDependencies。出處：`npm view lightweight-charts version peerDependencies`
- @playwright/test 最新 1.65.1；engines node `>=20`。出處：`npm view @playwright/test version engines`
- @testing-library/react 最新 16.3.3；peer 需 `@testing-library/dom ^10`、`@types/react`、`@types/react-dom`、react/react-dom 18 或 19（RTL 16 起 `@testing-library/dom` 要自己裝）。出處：`npm view @testing-library/react version peerDependencies`
- @testing-library/dom 最新 10.4.2。出處：`npm view @testing-library/dom version`
- @testing-library/jest-dom 最新 8.0.0；peer `vitest: >=5 <6`、`@testing-library/dom: >=10 <11`；engines node `>=22`。出處：`npm view @testing-library/jest-dom version peerDependencies engines`
- jsdom 最新 31.0.1；engines node `^22.22.2 || ^24.15.0 || >=26.0.0`。出處：`npm view jsdom version engines`
- happy-dom 最新 21.0.4；engines node `>=20.0.0`。出處：`npm view happy-dom version engines`
- 本機 node 是 v22.16.0，裝 jsdom 31.0.1 會出 `EBADENGINE`（需 `^22.22.2`；其依賴 undici 8.14.0 需 `>=22.19.0`），但測試仍能跑過。出處：scratchpad 實測 `npm i jsdom@31.0.1` 的 warn，與 `npx vitest run` 1 passed
- repo CI 用 `actions/setup-node@v4` 且 `node-version: 22`。出處：`/Users/ray.shao/day-trading/.github/workflows/ci.yml` 第 12–14、31–33 行
- assumption: setup-node 的 `22` 會解析到最新 22.x（目前應 ≥ 22.22.2），故 CI 上 jsdom 31 不會有 engine 問題；未實際查 CI 執行的 node 版本。
- vitest 5.1.2 + @vitejs/plugin-react 6.3.0 + jsdom 31.0.1 + @testing-library/react 16.3.3 + jest-dom 8.0.0 + react 19.3.1 + zustand 5.1.0 + lightweight-charts 5.3.0 可在同一專案 `npm i` 成功，npm 無 ERESOLVE 衝突。出處：scratchpad 實測，`added 154 packages ... found 0 vulnerabilities`（只有 EBADENGINE warn）

## 2. lightweight-charts 5.3.0 API（出處：套件內 `dist/typings.d.ts`，`npm pack lightweight-charts@5.3.0` 解開；文件 https://tradingview.github.io/lightweight-charts/docs）

- 建圖：`createChart(container: string | HTMLElement, options?: DeepPartial<ChartOptions>): IChartApi`。出處：typings.d.ts 第 212 行
- v5 的 series 不再有 `addCandlestickSeries()`；用 `chart.addSeries(CandlestickSeries, options?, paneIndex?)`，`CandlestickSeries` 從套件 import。出處：typings.d.ts 第 1640 行 `addSeries<T extends SeriesType>(definition, options?, paneIndex?)`，第 2576 行範例 `chart.addSeries(CandlestickSeries)`，第 5072 行 `candlestickSeries as CandlestickSeries`
- K 線資料 `CandlestickData { time, open, high, low, close, color? }`（`OhlcData` 加選用的 `color`）。出處：typings.d.ts 第 837 行
- `series.setData(data[])` 整批設定。出處：typings.d.ts 第 2440 行
- `series.update(bar, historicalUpdate?)`：新 bar 時間必須 ≥ 最後一筆；等於最後一筆時間則取代該筆；`historicalUpdate: true` 才能改非最後一筆（較慢）。出處：typings.d.ts 第 2455–2466 行的 JSDoc
- 時間型別 `UTCTimestamp = Nominal<number, "UTCTimestamp">`，單位為秒，需 `ms/1000 as UTCTimestamp`。出處：typings.d.ts 第 5051 行；範例資料時間用法見 https://tradingview.github.io/lightweight-charts/docs/time-zones（`new Date(originalTime * 1000)`，秒）
- price line：`series.createPriceLine(options: CreatePriceLineOptions): IPriceLine`，`CreatePriceLineOptions = Partial<PriceLineOptions> & Pick<PriceLineOptions,"price">`；選項含 `price`、`color`、`lineStyle`、`axisLabelVisible`、`title`、`axisLabelColor`、`axisLabelTextColor`。出處：typings.d.ts 第 2551、3640、4737 行
- 線型 enum `LineStyle { Solid = 0, Dotted = 1, Dashed = 2, ... }`（runtime enum，需 import）。出處：typings.d.ts 第 73–85 行
- markers：v5 是 plugin，`createSeriesMarkers(series, markers?, options?)` 回傳 `ISeriesMarkersPluginApi`（舊的 `series.setMarkers` 在 v5 不在 typings；本條為依 typings 搜尋的結果）。出處：typings.d.ts 第 294、2644 行
- marker 欄位：`time, position, shape, color, id?, text?, size?`；`position` 為 `"aboveBar" | "belowBar" | "inBar"`（或 `atPriceTop/Bottom/Middle`）；`shape` 為 `"circle" | "square" | "arrowUp" | "arrowDown"`。出處：typings.d.ts 第 3977–3990、4940–4954 行
- 時區：函式庫不原生支援時區，所有時間一律視為 UTC；要顯示某時區的牆上時間，要自己把每根 bar 的時間加上該時區 offset（讓「UTC 時間」等於目標時區的當地時間）。出處：https://tradingview.github.io/lightweight-charts/docs/time-zones
- 文件建議的純 JS 作法：用 `Intl.DateTimeFormat(…, { timeZone, hourCycle: 'h23' })` 的 `formatToParts` 取當地年月日時分秒，再 `Date.UTC(...)/1000`；formatter 建一次重複用。出處：同上
- 夏令時間回撥時，重複的那一小時換算後時間會相同或更早，而 series data 必須遞增，需先去除或合併再 `setData`。出處：同上（info 區塊）。（台灣無 DST，但若日後做美股商品會遇到。）
- 沒有 `timeScale.timeZone` 之類的選項；時區只能靠轉資料，加上自訂格式化器。出處：同上「Why does the chart not convert time zones?」；typings 的 `TimeScaleOptions`（第 4467 行起）只有 `tickMarkFormatter`
- crosshair 時間標籤：`localization.timeFormatter?: TimeFormatterFn | null`，`TimeFormatterFn = (time) => string`。出處：typings.d.ts 第 3355、5027 行
- 時間軸刻度標籤：`timeScale.tickMarkFormatter?: TickMarkFormatter`，簽名 `(time, tickMarkType, locale) => string | null`。出處：typings.d.ts 第 4473、5000 行
- 要顯示時分秒：`timeScale.timeVisible: boolean`、`timeScale.secondsVisible: boolean`。出處：typings.d.ts 第 1429、1435 行
- 實測型別：在 `strict` 下 `localization: { timeFormatter: (t) => String(t) }` 會報 `TS7006: Parameter 't' implicitly has an 'any' type`，參數要明確標型別（如 `(t: Time)`）。出處：scratchpad 實測 `npx tsc -p .`
- 實測：`createChart`、`CandlestickSeries`、`LineStyle.Dashed`、`createSeriesMarkers`、`setData`、`createPriceLine` 以 `UTCTimestamp` 資料呼叫，除上一條外 TS 7.0.2 無型別錯誤。出處：scratchpad 實測 `npx tsc -p .`
- 套件為 ESM（`"type": "module"`，`"module": "dist/lightweight-charts.production.mjs"`）。出處：解開的 package.json 第 15–16 行
- assumption: lightweight-charts 需要真實 canvas，jsdom/happy-dom 單元測試中無法建圖（未實測）；建議把圖表相關資料轉換寫成純函式測，圖表本身用 Playwright 驗。

## 3. Vite dev server 讀 repo 根目錄的 `data/`

- `publicDir`：預設 `"public"`；內容 dev 時從 `/` 提供，**build 時會原樣複製到 outDir**；可設 `false` 關閉。出處：https://vite.dev/config/shared-options#publicdir （原文 https://raw.githubusercontent.com/vitejs/vite/main/docs/config/shared-options.md 第 90–99 行）。→ 把 `publicDir` 指向 `data/` 會讓原始 tick 進 `dist/`，不可用。
- `server.fs.strict` 預設 `true`，限制只能提供 workspace root 內的檔案；`server.fs.allow` 可放行其他目錄，經 `/@fs/<絕對路徑>` 存取。出處：https://vite.dev/config/server-options#server-fs-strict 、`#server-fs-allow`
- `server.fs.deny` 預設 `['.env', '.env.*', '*.{crt,pem,key,p12,pfx,cer,der}', '.npmrc', '.yarnrc.yml', '**/.git/**']`，優先於 allow。出處：https://vite.dev/config/server-options#server-fs-deny
- plugin 的 `configureServer(server)` 可用 `server.middlewares.use(...)` 加自訂 middleware（connect），預設先於 Vite 內部 middleware 執行。出處：https://vite.dev/guide/api-plugin#configureserver
- 實測：Vite 的 root 設為 `web/`、repo 根有 `data/sample.csv`，用 `configureServer` middleware 掛 `/data` 後 `curl localhost:5199/data/sample.csv` 回傳檔案內容。出處：scratchpad 實測
- 實測：同一專案 `curl localhost:5199/@fs<絕對路徑>/data/sample.csv` 回 HTTP 200（`/@fs/` 路徑在 root 位於專案內時即可存取；但這會暴露絕對路徑，不建議給前端用）。出處：scratchpad 實測
- 實測：`/data/../package.json` 在 dev server 回的是 SPA fallback 的 index.html，不是 package.json（middleware 內仍應自行檢查解析後路徑在 `data/` 內）。出處：scratchpad 實測 `curl --path-as-is`
- 實測：`vite build` 後 `grep -rl "SECRET-TICK" dist` 無結果，`dist` 只有 `index.html` 與 `assets/index-*.js`：只要 `data/` 不在 publicDir 且沒有被 `import`，就不會被打包。出處：scratchpad 實測 `npx vite build`
- 注意：middleware 只在 dev server 生效；`vite build` / `vite preview` 都沒有 `/data`。若 Playwright 的 `webServer` 跑 `vite preview`，載不到資料；用 dev server 或在測試中攔截 `/data`。出處：實測 `vite build` 輸出無 data；`preview` 沒有 configureServer（assumption: `preview` 要靠 `configurePreviewServer`，未實測）
- 若 Vite root 保持在 repo 根目錄（不設 `root: 'web'`），`/data/x.csv` 本來就在 root 內，dev 時會被當作靜態檔提供（assumption: 未實測；注意 `data/` 內的 `.csv` 等檔若被當成模組 import 才會進 bundle）。

## 4. Playwright

- `webServer` 設定：`command`、`url`（或 `port`，已 deprecated）、`reuseExistingServer`、`timeout`（預設 60000）、`stdout`/`stderr`、`cwd`、`env`；範例用 `reuseExistingServer: !process.env.CI`。出處：https://playwright.dev/docs/test-webserver
- `url` 需回 2xx/3xx/400/401/402/403 才算啟動完成。出處：同上
- 啟動 Vite 的寫法（依上述欄位組出，非文件原文）：`webServer: { command: 'npx vite --port 5173 --strictPort', url: 'http://localhost:5173', reuseExistingServer: !process.env.CI }`。assumption: 範例指令是推導而非文件逐字範例，`--strictPort` 為 Vite CLI 旗標，未在本調查實測與 Playwright 組合。
- 在 GitHub Actions 只裝 chromium：`npx playwright install --with-deps chromium`。出處：https://playwright.dev/docs/browsers （原文 `docs/src/browsers.md` 第 122 行）
- 官方 CI 範本：`runs-on: ubuntu-latest`，`actions/setup-node`，`npm ci`，`npx playwright install --with-deps`，`npx playwright test`，再 `actions/upload-artifact` 上傳報告。出處：https://playwright.dev/docs/ci-intro
- `await expect(page).toHaveScreenshot()`：第一次執行產生 baseline，之後比對；可傳名稱 `toHaveScreenshot('landing.png')`；選項 `maxDiffPixels`、`threshold`、`stylePath`。出處：https://playwright.dev/docs/test-snapshots
- baseline 檔名含瀏覽器與平台（如 `chromium-darwin`），不同平台字型與渲染不同，要各自一份；文件建議在產生 baseline 的同一環境執行比對。出處：同上
- 更新 baseline：`npx playwright test --update-snapshots`。出處：同上
- 全域設定寫法：`defineConfig({ expect: { toHaveScreenshot: { maxDiffPixels: 100 } } })`。出處：同上
- 與 CLAUDE.md 的「baseline 在 CI 同一環境產生」一致：本機 macOS 產的 baseline 檔名是 `-darwin`，CI 上 ubuntu 讀不到會當作新 baseline 而失敗（assumption: CI 上缺 baseline 時的失敗行為未實測）。

## 5. TypeScript 7 + React JSX、Vitest 搭 jsdom

- `typescript` 7.0.2 為 `latest` dist-tag；套件 bin 仍是 `tsc`（`bin/tsc`），所以現有 `npm run typecheck`（`tsc --noEmit`）不需改指令。出處：`npm view typescript bin dist-tags --json`
- repo 目前 tsconfig：`strict`、`noEmit`、`target ES2022`、`module ESNext`、`moduleResolution bundler`、`include: ["src","test"]`，沒有 `jsx` 與 `lib`。出處：`/Users/ray.shao/day-trading/tsconfig.json`
- 加 React 需在 tsconfig 加 `"jsx": "react-jsx"` 與 `"lib": ["ES2022","DOM","DOM.Iterable"]`（要用 `HTMLElement` 等 DOM 型別；現有 tsconfig 的 `include` 也要加 UI 的目錄）。出處：scratchpad 實測用此設定 `npx tsc -p .` 可編譯 `.tsx`
- 實測：TS 7.0.2 + `@types/react@19.3.3` + `@types/react-dom@19.3.0` 的 JSX 型別檢查有效：`<div foo={1}/>` 報 `TS2322 ... Property 'foo' does not exist`，`const y: number = <span/>` 報 `Type 'Element' is not assignable to type 'number'`。出處：scratchpad 實測
- 實測：`zustand@5.1.0` 的 `create<{n:number}>(() => ...)` 搭 `useS(s => s.n)` 在 TS 7.0.2 下通過型別檢查。出處：scratchpad 實測
- Vitest 環境：預設 `node`；可用 `test.environment: 'jsdom'`，或在檔頭寫 `// @vitest-environment jsdom` 逐檔指定。出處：https://vitest.dev/config/environment 、https://vitest.dev/guide/environment
- 實測：檔頭 `// @vitest-environment jsdom` 加 `@testing-library/react` 的 `render` + `screen.getByRole` 在 vitest 5.1.2 通過（`1 passed`），不需要 vite plugin-react（esbuild/oxc 內建 JSX 轉換吃 tsconfig `jsx`；assumption: 此測試沒有裝 plugin-react 於 vitest config，只靠預設轉換）。出處：scratchpad 實測 `npx vitest run`
- 實測：vitest 預設 `globals: false` 時，RTL 不會自動 cleanup（RTL 只在全域有 `afterEach` 時自動註冊），同檔第二個 test 看到前一個 test 的 DOM（`expected 2 to be 1`）。要在 setup 檔 `afterEach(cleanup)` 或設 `test.globals: true`。出處：scratchpad 實測 `src/two.test.tsx`；RTL `dist/index.js` 第 18–26 行 `if (typeof afterEach === 'function')`
- 實測：happy-dom 21.0.4 同樣有此 cleanup 現象（但 sed 失敗，該輪實際仍跑 jsdom；happy-dom 本身未單獨驗證）。出處：scratchpad 實測，assumption: happy-dom 可用但未驗證。
- 現有 `npm test` 是 `vitest run`，沒有 config 檔，環境是 node；引擎測試不受影響，UI 測試用 docblock 逐檔指定 jsdom 即可。出處：`/Users/ray.shao/day-trading/package.json`、CLAUDE.md Verify 區

## 會影響設計的重點

1. 時區要自己轉資料：lightweight-charts 全程 UTC、沒有時區選項，K 線 `time` 要用「加上台北 offset 的 UTCTimestamp 秒」，標記/price line/crosshair 也都要用同一套轉換；轉換函式做成純函式放引擎外並單元測。
2. v5 API 與舊教學不同：`addSeries(CandlestickSeries)`、`createSeriesMarkers` plugin、`LineStyle.Dashed/Dotted`；`update()` 只能追加或改最後一根，回放往回跳要 `setData` 重設。
3. `data/` 不要用 `publicDir`（build 會複製進 dist，違反不散布原始資料的規則）；用 `configureServer` middleware 只在 dev 提供 `/data`，已實測 `vite build` 不含資料；Playwright 的 `webServer` 要跑 dev server，不能用 `preview`。
4. 版本：vite 8.4.0 + plugin-react 6.3.0 + vitest 5.1.2 互相相容；jsdom 31 要 node ≥ 22.22.2，本機 22.16.0 有 engine 警告但能跑，建議 `.nvmrc`/CI 釘版本，或改用 happy-dom（node ≥ 20）降低風險。
5. TS 7 的 JSX 型別沒問題，只要在 tsconfig 加 `jsx: react-jsx` 與 DOM `lib`；vitest 若用 RTL 需 `afterEach(cleanup)` 或 `globals: true`；jest-dom 8 的 peer 要求 `vitest >=5 <6` 與 `@testing-library/dom ^10`。
