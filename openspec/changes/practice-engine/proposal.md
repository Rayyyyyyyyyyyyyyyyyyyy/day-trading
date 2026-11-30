## Why

使用者要用歷史行情練當沖、累積真實經驗（`docs/practice-engine/discussion.md`）。練習器的 UI 必須建在一個算得對的引擎上：撮合、虧損底線、考核判定與統計錯了，累積的經驗與數字都不可信。這個 change 交付 spec M1 核心引擎（無 UI），加上取得免費真實 tick 的下載腳本，下一個 change 才接 UI。

## What Changes

- 新增 Python 下載腳本：從期交所「前30個交易日期貨每筆成交資料」抓指定商品（預設小台 MTX）的近月 tick，依交易日存成本機一天一檔，日期隱藏於索引，增量更新，異常日標記。
- 新增 TypeScript 引擎（純函式、不碰 DOM）：
  - `feed`：讀一天的 tick 檔，依 seed 抽日、逐 tick 播放，組 1 分 / 5 分 K。
  - `broker`：市價單加滑價、必帶停損、可選停利、跳空停損、手續費、損益與 R。
  - `rules`：建議口數、虧損底線（EOD / 盤中、可鎖定）、每日虧損上限、個人風控、考核通過與一致性、帳戶狀態。
  - `stats`：勝率、平均賺賠、期望值（R）、獲利因子、最大回撤、最長連敗。
- 商品規格參數化（每點價值、跳動單位、手續費、滑價、時段），內建 MTX 與 MNQ；內建規則組 Topstep 50K、Apex 50K EOD、小台 50K 練習。
- 新增 CI：型別檢查、Vitest、Python unittest，以及 agent-flow 的 `evidence-check`。
- 偏離原 spec 的計算（理由見 `docs/practice-engine/discussion.md` Decisions）：跳空停損以跳空價成交、建議口數計入滑價與手續費、一致性以嚴格小於判定（BestDay < ratio × Profit，剛好等於不過），Topstep 預設 ratio 0.55。

不在這個 change：UI（圖表、播放控制、下單面板、localStorage）、合成行情、1 分 K 拆 tick、Databento 等付費或需帳號的資料源、交易標籤與分組比較、蒙地卡羅、匯出。

## Capabilities

### New Capabilities
- `tick-download`: 期交所逐筆成交下載、交易日切分、隱藏日期、增量更新、異常日標記
- `tick-feed`: 讀一天的 tick 檔、依 seed 抽日、逐 tick 播放、組 1 分 / 5 分 K
- `order-broker`: 下單、成交模型、持倉、停損停利觸發、手續費、損益與 R
- `challenge-rules`: 建議口數、虧損底線、每日上限、個人風控、考核通過與帳戶狀態
- `trade-stats`: 交易統計與淨值曲線
- `practice-day`: 一個交易日從開盤到強制平倉的完整流程，串起以上四個模組

### Modified Capabilities

（無，repo 尚無既有 spec）

## Impact

- 新增 `package.json`（Vite + TypeScript + Vitest，dev dependencies）、`tsconfig.json`、`src/feed`、`src/broker`、`src/rules`、`src/stats`、`src/day`、`test/`。
- 新增 `scripts/fetch_taifex.py` 與其測試（只用 Python 標準函式庫）。
- 新增 `.github/workflows/ci.yml`。
- 本機 `data/` 存下載的行情，已在 `.gitignore`；repo 公開，原始資料不進 git。
- 對外連線只有下載腳本讀期交所公開檔案；無金鑰、無付費。
