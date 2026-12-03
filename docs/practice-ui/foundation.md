# practice-ui - foundation

## 引擎介面（repo）

- `createDay(challenge, dayFile, instrument)` 回傳 `Session`，或 `{ rejected: "challenge-closed" | "no-ticks" }`。收盤時間取 `challenge.ruleSet.flatTime ?? instrument.flatTime`。— `src/day/index.ts:12-17`
- `step(session)` 回傳 `{ session, events }`。事件型別有 `exit`、`breach`、`daily-limit`、`warn {room}`、`day-closed {record, needMore}`。— `src/day/index.ts:7,63`
- `act(session, action)` 回傳 `{ session, rejected? }`，不回事件；action 是 `place {order}`、`flatten`、`moveStopToEntry` 三種之一。拒絕原因有：`day-closed`、`challenge-closed`、`no-tick`，以及 `canPlace` 和 broker 的拒絕原因。— `src/day/index.ts:6,86-90`
- `Session` 的欄位：`challenge`、`instrument`、`broker.position`、`ticks`、`i`、`last`、`dayNo`、`dayId`、`startBalance`、`realized`、`locked`、`tradesOpened`、`done`、`flatMs`。— `src/day/index.ts:8`
- 下單的 `Order` 型別是 `{ side, qty, stop?: {pts}|{price}, target?: {pts}|{r} }`。broker 的拒絕原因有 `stop-required`、`bad-stop`、`position-open`、`bad-qty`、`bad-target`。— `src/broker/index.ts:4-5`
- `canPlace` 的拒絕原因有 `day-locked`、`trades-limit`、`max-contracts`、`risk-over-limit`。— `src/rules/index.ts:40-46`
- 規則相關的輔助函式：`suggestQty`、`perContractRisk`、`floorOf`、`newChallenge`。— `src/rules/index.ts:5-19`
- 預設規則組 `TOPSTEP_50K`、`APEX_50K_EOD`、`MTX_50K_PRACTICE` 都沒有設 `flatTime`。— `src/rules/presets.ts`
- 商品參數：MTX 收盤時間 `flatTime: "13:40"`、時區 `Asia/Taipei`、開盤 `08:45`；MNQ 時區 `America/New_York`、開盤 `09:30`、收盤 `16:10`。— `src/instruments.ts:4,6`
- 行情相關函式：`pickDay(index, seed, exclude)`、`sessionTicks`、`buildBars(ticks, minutes, sessionStartMs)`、`hhmmToMs`、`mulberry32`。— `src/feed/index.ts`
- 統計：`computeStats(trades, startBalance)`、`equityCurve(trades, startBalance)`。— `src/stats/index.ts:11,41`
- `Trade.tags` 是 `Record<string, unknown>`，可以存檢討時填的標籤。— `src/types.ts:7`
- 本機資料：`data/index.json` 有 29 筆，每筆格式是 `{id, date, contract, open, high, low, close, rangePts, volume, flags}`；小台 2026-10 的價位約 47,000。指令：`python3 -c "import json;…"`，執行結果顯示第一筆是 `{'id': 'd428f759a68c', 'date': '2026-10-16', … 'open': 47158 …}`。
- `data/` 已列入 gitignore，CI 上不會有這份資料，所以測試要用手寫的日檔。— `CLAUDE.md`「資料」
- main 分支有保護，`test` 和 `evidence-check` 兩個檢查都要通過。— `docs/practice-engine/discussion.md` Decisions 2026-11-30

## 設計

- 產品事實見 `PRODUCT.md`；畫面、狀態與互動見 `docs/ui-design/brief.md`；構圖參考 `docs/ui-design/canon.html`，是 impeccable 選擇頁上使用者選定的 HTML 草圖。

## 前端堆疊（外部來源）

見 `docs/practice-ui/foundation-research.md`。
