# Prop firm 規則研究：Topstep 50K Combine vs Apex 50K EOD Evaluation

存取日期：2026-11-30。Topstep 頁面以 WebFetch 直接讀取。Apex 的 apextraderfunding.com 與 support.apextraderfunding.com 全部回 HTTP 403，只能取得 WebSearch 對這些 URL 的摘要，所以 Apex 欄位是「摘要轉述，非逐字原文」，需人工到頁面複核。

## Topstep 50K Trading Combine

| 項目 | 值 | 來源 |
|---|---|---|
| start balance | $50,000 | [1] |
| profit target | $3,000 | [2] |
| MLL | $2,000，起始 floor $48,000 | [1][2] |
| drawdown 類型 | floor 依 end-of-day balance 上移、不下移；但 MLL 即時監控且含 unrealized P&L，盤中觸及即 liquidate | [1] |
| floor 鎖定 | "Locks permanently once it reaches your starting balance"，即 floor 停在 $50,000（EOD balance 達 $52,000 時） | [1] |
| DLL | 選填（optional），50K = $1,000，購買時決定、不可改。觸發不是違規也不 fail，只是當 session 強制停止：平倉、撤單、封鎖到次一 session 5 PM CT | [2][3] |
| DLL 是否含 unrealized | 未查證：[3] 只寫 "Net P&L hits or exceeds the DLL"，未定義 | [3] |
| consistency | "Your best single day must stay below 55% of your Profit Target"（50K 建議最佳日 < $1,650）。超過則 Profit Target 上調。注意基準是 Profit Target，不是實際總獲利 | [2] |
| min trading days | 2 | [2] |
| 何謂 trading day | 交易日 5:00 PM CT 至次日 3:10 PM CT；「何種日算有效 trading day」（例如是否需最低損益）未查證 | [2] |
| max contracts | 5 mini / 50 micro（MNQ 屬 micro，上限 50） | [2] |
| flat time | 3:10 PM CT = 4:10 PM ET（CT 轉換為我自行換算，頁面未列 ET） | [2] |

Topstep 與 Apex 的衝突：搜尋摘要提到 Responsible Trading Program 頁面稱新 Combine 自動套用 DLL，與 [2][3] 的 "optional" 不一致。該頁未實際讀取，故 DLL 是否必選標為未查證 [4]。

## Apex 50K EOD Evaluation（全為搜尋摘要，頁面 403）

| 項目 | 值 | 來源 |
|---|---|---|
| start balance | $50,000（由 account size 推得，摘要未明列）未查證 | [5] |
| profit target | $3,000 | [5][6] |
| max drawdown | $2,000，End Of Day 類型 | [5][6] |
| EOD threshold 計算 | 每個交易日 4:59:59 PM ET 依收盤 balance 重算，追蹤最高 EOD balance、不下移，下一 session 生效 | [7] |
| 評估期 floor 鎖定 | 未查證：+$100（$50,100）停止追蹤的說法只見於 PA/Live 頁面，評估期是否同樣鎖定未確認 | [7][8] |
| DLL | $1,000，固定不隨獲利增加；觸發後平倉並暫停當日交易，不 fail；以 total equity 衡量（含 realized + unrealized）；每日 6 PM ET 重置。注意：僅 EOD 評估有 DLL，intraday trailing 評估沒有 | [5][9] |
| consistency | Evaluation 無 consistency rule（consistency 於 PA 階段才出現；payout 為 50%：單一獲利日不得達總獲利 50%，舊制為 30%） | [7][10] |
| min trading days | 1（首頁列 "Days To Pass 1"）。何謂 trading day 未查證 | [6] |
| max contracts | 6 mini / 60 micro（摘要稱 contract limits 全程固定）。舊版 legacy 為 10 minis，勿混用 | [6] |
| flat time | 未查證：摘要只見 legacy 頁有 4:59 PM ET 規定，現行 EOD 評估頁未確認 | [7] |
| unrealized P&L 是否計入盤中 breach | 部分：DLL 計入 unrealized [9]；EOD drawdown threshold 本身只在收盤更新，盤中是否以 unrealized 判定觸及未查證 | [7][9] |

## 來源（存取日 2026-11-30）
1. https://help.topstep.com/en/articles/8284204-what-is-the-trading-combine
2. https://help.topstep.com/en/articles/8284197-trading-combine-parameters
3. https://help.topstep.com/en/articles/10490293-daily-loss-limit-in-the-trading-combine-and-express-funded-account
4. https://help.topstep.com/en/articles/13620045-what-is-the-responsible-trading-program （僅見搜尋摘要）
5. https://apextraderfunding.com/help-center/eod-trailing-drawdown-accounts/eod-evaluations/ （403，搜尋摘要）
6. https://apextraderfunding.com/?picker_balance=50k&picker_fee=nofee&picker_type=trail-eod （403，搜尋摘要）
7. https://apextraderfunding.com/help-center/eod-trailing-drawdown-accounts/eod-drawdown-explained/ （403，搜尋摘要）
8. https://apextraderfunding.com/help-center/eod-trailing-drawdown-accounts/eod-performance-accounts-pa/ （搜尋摘要）
9. https://apextraderfunding.com/help-center/additional-helpful-items/daily-loss-limit-explained/ （搜尋摘要）
10. https://apextraderfunding.com/help-center/eod-trailing-drawdown-accounts/eod-payouts/ （搜尋摘要）

## TypeScript 對應
```ts
const topstep50k = {
  name: "Topstep 50K Combine",
  startBalance: 50000,
  profitTarget: 3000,
  maxLoss: 2000,
  drawdownType: "eod", // floor 依 EOD balance 上移；但 breach 即時含 unrealized（見上表）
  floorLockAt: 50000, // floor 達 start balance 即永久鎖定
  dailyLossLimit: 1000, // 選填；觸發只停當 session，不 fail
  consistencyRatio: 0.55, // best day < 55% of Profit Target（基準是 target）
  minDays: 2,
  maxContracts: 50, // micro；5 mini
  flatTime: "16:10 ET", // 3:10 PM CT
};
const apex50kEod = {
  name: "Apex 50K EOD",
  startBalance: 50000, // 未查證：由 account size 推得
  profitTarget: 3000,
  maxLoss: 2000,
  drawdownType: "eod",
  // floorLockAt: 未查證（+$100 僅見 PA/Live 頁面）
  dailyLossLimit: 1000, // 觸發只停當日，不 fail；含 unrealized
  // consistencyRatio: 評估期無此規則（PA 階段 payout 為 0.5）
  minDays: 1,
  maxContracts: 60, // micro；6 mini
  // flatTime: 未查證（4:59 PM ET 僅見 legacy 頁）
};
```

## 未查證清單
- Apex：全部欄位未逐字讀取原文（403）；start balance、floor lock、flat time、盤中 unrealized breach 判定、trading day 定義。
- Topstep：DLL 是否仍為選填（Responsible Trading Program 衝突）、DLL 是否含 unrealized、有效 trading day 定義。
