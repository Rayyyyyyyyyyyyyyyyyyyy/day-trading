# practice-engine - discussion

## Original words

> /Users/ray.shao/Desktop/MNQ\ 當沖模擬練習器\ Spec.md
> 你先看 然後用openspec 思考

（規格已複製為 `docs/mnq-practice-spec.md`）

2026-11-27:

> 不是要玩 我要真的用來累積當沖經驗

2026-11-30:

> 你去research 有沒有歷史資料api 可以串
> 然後用script 去random 走勢
> 畢竟未來也不知道怎麼走

> 可以練習到就好

> https://github.com/public-apis/public-apis?tab=readme-ov-file
> 這裡面找不到嗎

> 不用局限於mnQ 台股也可以

> 基本上操作規則都是一樣的
> 搞清楚狀況  我只是要練習當沖交易

> 用爬蟲也可以爬吧

> 對啊 那幹嘛要用Databento

> 爬蟲就跑 先看今天日期 然後抓到上一次已收盤

## Finish line

- C1 一個 Python 腳本從期交所「前30個交易日期貨每筆成交資料」抓小台（MTX）近月 tick，依交易日存成 `data/days/<隨機 id>.json` 一天一檔與 `data/index.json`；真實日期只在索引；再跑只抓缺的日子；異常日（無日盤、轉倉日）標記。
  Evidence: `python3 -m unittest discover -s scripts` 用手寫的 Big5 同格式樣本通過（repo 是公開的，期交所原始資料不進 git）；本機實跑一次的輸出（抓到的天數、每檔筆數）貼在整合 PR。
- C2 `feed` 讀一天的檔案，依時間順序逐 tick 播放，並組出與 tick 一致的 1 分 / 5 分 K；同一 seed 抽到同一天。
  Evidence: `npx vitest run src/feed` 通過。
- C3 `broker` 依 spec 的成交模型下單、持倉、觸發停損停利、算手續費與損益，商品規格（每點價值、跳動單位）是參數。
  Evidence: `npx vitest run src/broker` 通過，案例數值附手算。
- C4 `rules` 判定虧損底線（EOD / 盤中、可鎖定）、每日虧損上限、個人風控、建議口數、考核通過與一致性，輸出狀態 進行中 / 當日鎖定 / 通過 / 失敗。
  Evidence: `npx vitest run src/rules` 通過，含 spec 列的邊界（剛好碰到底線、一致性剛好 55%）。
- C5 `stats` 算筆數、勝率、平均賺賠、期望值（R）、獲利因子、最大回撤、最長連敗。
  Evidence: `npx vitest run src/stats` 通過。
- C6 用一個手寫、與期交所同格式的固定交易日加一組腳本化交易跑完一天，最後餘額、底線、統計都等於手算值（spec M1 完成條件）。
  Evidence: `npx vitest run test/scripted-day` 通過，手算過程寫在測試旁。

## Authorizations

## Decisions

- 2026-11-30 agent: 第一條終點線是 spec 的 M1 核心引擎（無 UI），加上歷史資料下載腳本（使用者要累積真實經驗，合成行情量不到判讀能力；explore 中說明，使用者回「對啊」）。
- 2026-11-30 agent: Ruling: 資料來源用期交所官方免費的近 30 交易日逐筆成交，預設商品小台 MTX 日盤 08:45–13:45 - 免費、免帳號免金鑰、真實 tick 免猜 K 內路徑、白天可練 - 若錯：只有 30 天起量，需定期執行累積；換來源只換腳本。
- 2026-11-30 agent: Ruling: 商品規格參數化（每點價值、跳動單位、手續費、時段），預設 MTX（NT$50/點、1 點跳動），保留 MNQ（US$2/點、0.25 點）規格 - 使用者說各市場操作規則相同 - 若錯：只是設定值。
- 2026-11-30 agent: Ruling: 「random 走勢」以「隨機抽一個真實交易日、隱藏日期」實現；合成行情、區塊重抽不在這條終點線 - 使用者說「可以練習到就好」 - 若錯：之後加 `feed` 的另一個來源。
- 2026-11-30 agent: Ruling: 不用 Databento / Shioaji / Fugle - 都要帳號或金鑰，期交所免費來源已足夠 - 若錯：要多年資料時再加。
- 2026-11-30 agent: Ruling: 跳空穿越停損時成交價 = 跳空後價格 − side × 滑價（比 spec 原文的停損價保守）- 練習器寧可偏嚴 - 若錯：一個函式。
- 2026-11-30 agent: Ruling: 建議口數的每口風險 = 停損點數 × 每點價值 + 2 × 滑價 + 2 × 手續費，讓停損實際虧損不超過預算 - spec 目的是「先算口數」- 若錯：公式回到 spec 原文。
- 2026-11-30 agent: Ruling: 一致性維持 spec 的形式 BestDay < ratio × Profit（嚴格小於）且 Profit ≥ Target，Topstep 預設 ratio 改為 0.55；「還需要再賺多少」= 讓 BestDay < ratio × Profit 成立的最小金額（以 0.01 為單位），剛好等於門檻算不過 - Topstep 官方「最佳日必須低於 55%，超過則 Target 上調」（`docs/research/prop-firm-rules.md:16`）與此等價；spec 的 BestDay÷0.5−Profit 在剛好等於時會差一點 - 若錯：一個函式。
- 2026-11-30 agent: Ruling: Floor = min(max(Start−MLL, Peak−MLL), floorLockAt)；EOD 類型 Peak 為歷史最高收盤餘額 - spec 沒寫鎖定怎麼組合；Topstep 官方為達起始餘額即永久鎖定（`docs/research/prop-firm-rules.md:13`）- 若錯：一個函式。
- 2026-11-30 agent: Ruling: 預設規則組 Topstep 50K 用研究值（DLL $1,000 觸發只鎖當日、ratio 0.55、MinDays 2、50 口 micro）；Apex 50K EOD 用研究值但官網 403、全部欄位標未查證；小台預設規則組「小台 50K 練習」= Topstep 50K 金額 ×25（NT$50/點 ÷ US$2/點，兩指數點位相近），口數上限同為 50（金額與每點價值同乘 25，曝險比例不變）- 台灣沒有 prop firm，使用者說操作規則都一樣 - 若錯：設定值。
- 2026-11-30 agent: Ruling: breach / 每日上限觸發時用觸發當下 tick 價 ∓ 滑價強制平倉；引擎內時間一律用交易所當地時間，台灣時間只用於顯示 - spec 沒寫 - 若錯：一個函式。
- 2026-11-30 agent: Ruling: 逐 tick 撮合下一個 tick 只有一個價格，不會同時碰到停損與停利；spec 的「同 tick 先停損」不另做規則 - 若錯：之後換 1 分 K 拆 tick 時再加。
- 2026-11-30 agent: Verify commands: 每個 Scenario 一條，引擎用 `node scripts/vtest.mjs <路徑> "<測試名>"`（vitest 5.1.2 的 `-t` 沒對到測試會 exit 0，包裝改成沒有測試通過即 exit 1；`scripts/vtest.mjs` 以 `.agent-flow/config` 的 `protect:` 鎖住），腳本用 `python3 -m unittest scripts.test_fetch_taifex.FetchTaifexTest.<test>`。實作前全部失敗（`node_modules/.bin/vitest missing` 或測試不存在）。
- 2026-11-30 agent: CI：`.github/workflows/ci.yml` 的 `test` job 跑 `npm ci && npm run typecheck && npm test` 與 `python3 -m unittest discover -s scripts`（檔案存在才跑），`evidence-check` job 跑 `python3 .agent-flow/verify.py --head "$REF"`。
- 2026-11-30 agent: Repo 規則寫在 `CLAUDE.md`（Verify 指令、資料不進 git、引擎純函式、金額四捨五入）。分支保護：repo 尚無預設分支以外的保護，Plan PR 合併後再設 `main` 需要 `evidence-check`。
- 2026-11-30 agent: Ruling: 空 repo 的第一個 commit（`.gitignore`、OpenSpec 工具、規格）直接推上 `main` - 沒有預設分支就無法開 PR - 若錯：可 revert。
- 2026-11-30 agent: Ruling: 下載腳本先看今天（Asia/Taipei）日期，只抓今天以前的交易日，當天收盤後也不抓 - 使用者要求只抓已收盤的；當天檔案收盤前只有夜盤，收盤後補齊時間未知，練習又是隨機抽日、隱藏日期，晚一天抓無損 - 若錯：改成收盤後且檔案含日盤才抓。

- 2026-11-30 user: 接受單一 GitHub 帳號：review evidence 由獨立的 reviewer subagent（未參與實作）以 PR 作者同一帳號留言；merge check M4 依此紀錄放行。
- 2026-11-30 user: 同意在 `main` 開啟分支保護：必須透過 PR、`test` 與 `evidence-check` 通過、strict、enforce_admins、禁止 force push 與刪除；不要求 approval（單一帳號無法核准自己的 PR）。已用 `gh api` 設定。
- 2026-11-30 user: 授權 fix round 2 修改 `src/broker/**`（review finding 3：qty／target 驗證），回覆「A」。

## Open questions

- 一個模擬交易日練多長：預設整個日盤 08:45–13:45，夜盤不播；使用者要改再說。
- 期交所檔案的「成交數量(B+S)」是買賣雙邊合計還是單邊口數：寫腳本時用同一筆的成交量對照官方日行情確認。
- Apex 50K EOD 的值全部未逐字查證（官網 403）；Topstep 的 DLL 是否強制、是否含未實現損益未查證。下一步：使用者手動對照官網，或之後有人能開啟頁面時更新規則組。
- 期交所資料的授權只說未經授權不得重製散布，沒談個人本機使用：資料檔不進 git（`data/` 列入 `.gitignore`），只在本機。
