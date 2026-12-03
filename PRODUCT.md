# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Vite + React + TypeScript；K 線用 TradingView Lightweight Charts；狀態用單一 store（Zustand），整個 session 可序列化成 JSON 存 localStorage。引擎（`src/feed`、`src/broker`、`src/rules`、`src/stats`、`src/day`）已完成，UI 只讀狀態、發出動作。

## Users

單一使用者（repo 擁有者），自用、本機執行。目的是真的累積當沖經驗，不是玩：在考核規則的壓力下反覆練下單、停損與紀律，累積足夠樣本算出自己的勝率、期望值、最長連敗。

## Product Purpose

歷史 tick 回放練習器：隨機抽一個真實交易日（隱藏日期），逐 tick 播放，使用者在 prop firm 式考核規則下交易一天，多天構成一次考核。成功 = 使用者養成「先設停損、先算口數」的習慣，並得到可信的個人績效統計。

## Positioning

不是無限重來的模擬盤：每一天都計入考核，觸碰底線就失敗；真實期交所 tick（不是合成行情），日期隱藏、練完才揭曉；下單一律必帶停損，口數由風險預算算出。

## Operating Context

- 桌機、大螢幕、鍵盤為主；快捷鍵：空白鍵播放／暫停、B 做多、S 做空、F 平倉、→ 下一根 K。
- 一次練習 = 一個交易日。預設播完整日盤 08:45–13:45（小台 MTX，可加速 0.25x–8x、單步）；也可選只練開盤前 90 分鐘，到點即收盤。
- 流程：開始考核（選規則組、設個人風控）→ 開始一天 → 播放與下單 → 收盤強制平倉、更新底線 → 當日檢討（每筆貼標籤）→ 多天後考核結果（通過／失敗）。
- 暫停時可從容決策；播放中要能一眼看到未實現損益與距離底線還有多少。

## Capabilities and Constraints

- 商品：預設小台 MTX（NT$50/點、1 點跳動），保留 MNQ（US$2/點、0.25 點）；商品規格是參數。
- 下單：市價做多／做空，必帶停損（點數），停利可選（R 倍數或點數）；一鍵平倉；移動停損到成本價。下單前顯示風險金額、1R、建議口數、距離底線的剩餘空間。
- 規則組：Topstep 50K、Apex 50K EOD（數值未查證）、小台 50K 練習；狀態 進行中／當日鎖定／通過／失敗；剩 25% 時警示。
- 引擎行為 UI 必須處理：手動平倉造成失敗或鎖定當日時不回事件，UI 直接讀 `session.done`、`session.locked`、`challenge.status`；下單拒絕原因 `stop-required`、`bad-stop`、`position-open`、`bad-qty`、`bad-target`、`day-locked`、`risk-over-limit` 等要有對應的說明文字。
- 顏色慣例可切換：紅漲綠跌（台灣，預設）／綠漲紅跌（美國）。
- 資料：期交所 tick 只存本機 `data/`，不進 git；UI 讀 `data/index.json` 與 `data/days/<id>.json`。
- 只做桌機，不做手機版。
- 不做：真實下單、即時行情、多商品同時、多帳戶、指標大全、自動交易。

## Brand Commitments

- 視覺走類別標準：標準看盤軟體，不加額外世界觀（2026-11-30 使用者選定）。完成度對標券商下單軟體（元大、群益期貨下單匯）、TradingView、XQ 全球贏家：照它們的配置、密度與細節做到同等水準，不加反諷或夾帶的趣味。

## Evidence on Hand

- 真實資料：本機 `data/` 有 29 個交易日（2026-10-16 至 11-27）的 MTX tick，每檔 65,213–462,243 筆。
- 規格：`docs/mnq-practice-spec.md`；規則研究：`docs/research/prop-firm-rules.md`。
- 沒有品牌、logo、使用者見證或任何對外素材；不得捏造。

## Product Principles

1. 紀律先於操作：任何下單路徑都先經過停損與口數，沒有捷徑可繞過。
2. 後果是真的：失敗就是失敗，不提供「重來這一天」。
3. 數字可信：介面顯示的每個金額都等於引擎算出的值，不做四捨五入以外的美化。
4. 暫停時看全局，播放時只看關鍵：未實現損益、距離底線、當日損益永遠可見。
5. 檢討比交易重要：收盤後的標記與統計是一天的必要步驟，不是選配。

## Accessibility & Inclusion

漲跌不能只靠紅綠區分（色盲與紅綠慣例切換）：方向同時用符號（▲▼、+/−）或文字表示。全部操作可用鍵盤完成。
