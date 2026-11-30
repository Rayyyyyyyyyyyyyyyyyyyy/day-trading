# practice-engine - foundation

每行一個事實與其來源；沒有來源的標 `assumption:`。研究原文：`docs/research/taiwan-intraday-data.md`、`docs/research/mnq-historical-data.md`、`docs/research/prop-firm-rules.md`。

## 需求

- 規格：MNQ 當沖模擬練習器 spec，M1 = `feed`、`broker`、`rules`、`stats` 加單元測試，完成條件「用固定 seed 跑一個腳本化的交易日，損益與底線計算都符合手算」。來源：`docs/mnq-practice-spec.md:294`
- 成交與損益公式、R 與口數、MLL、DLL、通過條件、統計定義。來源：`docs/mnq-practice-spec.md:154-212`
- 資料模型 `RuleSet`、`PersonalRules`、`Bar`、`Trade`、`Challenge`。來源：`docs/mnq-practice-spec.md:227-267`
- 技術建議：Vite + TypeScript、Vitest、純前端；`feed`/`broker`/`rules`/`stats` 不碰 DOM。來源：`docs/mnq-practice-spec.md:269-288`

## 期交所逐筆成交資料

- 下載頁列出近 30 個交易日的檔案，每天有 `Dailydownload/Daily_YYYY_MM_DD.zip`（rpt）與 `Dailydownload/DailydownloadCSV/Daily_YYYY_MM_DD.zip`（csv），共 60 個連結。來源：`curl -sL https://www.taifex.com.tw/cht/3/dlFutPrevious30DaysSalesData` 後 grep，2026-11-30 輸出 `60`，最新 `Daily_2026_11_30.zip`
- 檔案 URL：`https://www.taifex.com.tw/file/taifex/Dailydownload/DailydownloadCSV/Daily_YYYY_MM_DD.zip`，zip 內一個同名 `.csv`。來源：2026-11-30 下載 `Daily_2026_11_27.zip`、`Daily_2026_11_30.zip` 解壓結果
- CSV 編碼 Big5，表頭：`成交日期,商品代號,到期月份(週別),成交時間,成交價格,成交數量(B+S),近月價格,遠月價格,開盤集合競價`。來源：`python3 -c "...readline().decode('big5')"` 對 `Daily_2026_11_30.csv` 的輸出
- 欄位含右側空白補齊，例：`20261127,MTX    ,202612     ,084500,39586,342,-,-,*`；時間 `HHMMSS`；開盤集合競價那筆第 9 欄為 `*`。來源：`Daily_2026_11_27.csv` 的 MTX 列
- 檔名日期 = 交易日；一檔包含前一個營業日 15:00 起的夜盤與該交易日 08:45–13:45 的日盤（`Daily_2026_11_27.csv` 的 MTX 202612：20261126 15–23 時、20261127 00–04 時、20261127 08–13 時）。來源：`awk` 依日期與小時計數的輸出
- 週一的檔案（`Daily_2026_11_30`）含上週五 15:00 到週六 05:00 的夜盤；2026-11-30 09:27 下載時尚無當天日盤。來源：`Daily_2026_11_30.csv` 依日期與小時計數（20261127 15–23、20261128 00–04）
- 同一檔含多個到期月份與價差單（如 `202612/202701`、週別 `202612W1`）；近月 `202612` 佔大宗（11/27 日盤 101,400 筆）。來源：`awk` 依到期月份計數
- 2026-11-27 MTX 202612 日盤：101,400 筆，價格 39,047–39,654，最後一筆 `134459`。來源：`awk` 輸出
- `Daily_2026_11_27.csv` 全商品 856,628 行；TX 68,921、MTX 170,810、TMF 352,280 筆。來源：`awk` 計數
- 只提供近 30 個交易日；更舊資料需走「交易歷史資料申請」。來源：https://www.taifex.com.tw/cht/3/dlFutPrevious30DaysSalesData （見 `docs/research/taiwan-intraday-data.md:13-16`）
- 授權：網站內容未經授權不得使用、重製、散布、公開，未談個人本機使用。來源：https://www.taifex.com.tw/cht/edu/userTerms （`docs/research/taiwan-intraday-data.md:19`）
- assumption: 「成交數量(B+S)」為買賣雙邊合計，單邊口數 = 值 ÷ 2（多數列為 2 支持此推論，未查官方定義）。

## 商品規格

- MTX 每點 NT$50、TX NT$200、TMF NT$10，跳動單位 1 點；日盤 08:45–13:45，夜盤 15:00–05:00；到期月份最後交易日 13:30 收盤。來源：https://www.taifex.com.tw/cht/2/mTX 、/tX 、/tMF（`docs/research/taiwan-intraday-data.md:96-100`）
- MNQ 每點 US$2、跳動 0.25 點。來源：`docs/mnq-practice-spec.md:18`
- 期貨交易稅十萬分之二；期貨商手續費由雙方議定。來源：https://www.taifex.com.tw/cht/4/feeSchedules（`docs/research/taiwan-intraday-data.md:95`）
- assumption: 小台手續費預設每口每邊 NT$50（可設）；滑價預設 1 跳。

## 環境

- Node v22.16.0、npm 11.6.0、Python 3.14.0（本機）。來源：`node --version; npm --version; python3 --version`
- Repo 尚無 commit，origin 為 GitHub 公開 repo `day-trading`，無預設分支。來源：`git log` 輸出 `does not have any commits yet`；`gh repo view` 輸出 `"defaultBranchRef":{"name":""}`、`"visibility":"PUBLIC"`
- OpenSpec 1.4.1，`openspec init --tools claude` 已執行。來源：`openspec --version`；使用者的 init 輸出

## 考核規則（預設規則組）

- Topstep 50K：起始 $50,000、目標 $3,000、MLL $2,000 EOD trailing（盤中即時檢查含未實現）、底線達起始餘額即永久鎖定、DLL $1,000（觸發只停當日）、最佳日須 < Profit Target 的 55%（超過則 Target 上調）、MinDays 2、50 口 micro、15:10 CT 平倉。來源：`docs/research/prop-firm-rules.md:9-20`（Topstep help center 直接讀取）
- Apex 50K EOD：目標 $3,000、MLL $2,000 EOD、DLL $1,000（觸發平倉暫停當日）、評估期無一致性、MinDays 1、60 口 micro。來源：`docs/research/prop-firm-rules.md:26-36`；官網 403，全部是搜尋摘要，`assumption:` 等級
