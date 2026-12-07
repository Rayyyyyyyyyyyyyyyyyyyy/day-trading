# trading-screen Specification

## Purpose
TBD - created by archiving change practice-ui. Update Purpose after archive.
## Requirements
### Requirement: Playback
Playback SHALL advance a simulated clock by real elapsed time × speed (0.25, 0.5, 1, 2, 4, 8) calling the engine's `step` for every tick up to it; pause SHALL stop the clock; next bar SHALL step every tick up to and including the first tick whose bar (counted from the session start) is later than the current tick's bar, and set the clock to that tick's time; playback SHALL stop when the day closes.

#### Scenario: Advance stops at the target time
- **WHEN** `advance` runs to a time between two ticks
- **THEN** every tick up to that time is stepped, the next one is not, and the events of those steps are returned
  Verify: `node scripts/vtest.mjs src/ui/lib "advance stops at the target time and collects events"`

#### Scenario: Next bar moves to the next bar with a tick
- **WHEN** `nextBar` runs with one-minute bars and a gap of ten minutes without ticks
- **THEN** the session lands on the first tick of the next bar after the gap
  Verify: `node scripts/vtest.mjs src/ui/lib "next bar skips empty minutes"`

#### Scenario: Playback stops at the close
- **WHEN** `advance` passes the flat time
- **THEN** the session is done and further `advance` calls step nothing
  Verify: `node scripts/vtest.mjs src/ui/lib "advance stops at day close"`

#### Scenario: Play and pause in the page
- **WHEN** the user presses play at 8x, waits, then pauses
- **THEN** the clock moves while playing and stays still after pause
  Verify: `node_modules/.bin/playwright test e2e/trading.e2e.ts -g "play advances the clock and pause stops it"`

### Requirement: Order preview and placement
The order panel SHALL require a stop in points, offer target none, R or points, prefill quantity with the engine's `suggestQty`, and show risk, 1R and the room to the floor after the order, all computed by engine functions. Buy and sell SHALL call `act` with the panel's values. A rejection SHALL be shown in Chinese under the buttons, never as a toast.

#### Scenario: Preview uses the engine formulas
- **WHEN** `preview` runs for a 30-point stop with the 小台 50K 練習 rules
- **THEN** suggested qty, risk, 1R and room equal `suggestQty`, `perContractRisk` × qty and equity − floor − risk
  Verify: `node scripts/vtest.mjs src/ui/lib "preview uses the engine risk formulas"`

#### Scenario: A stop too wide suggests zero
- **WHEN** the stop is so wide that one contract exceeds the risk budget
- **THEN** suggested qty is 0 and the panel says 停損太寬 and disables buy and sell
  Verify: `node scripts/vtest.mjs src/ui/components "stop too wide disables orders"`

#### Scenario: Every engine rejection has Chinese text
- **WHEN** every rejection code of broker, canPlace, act and createDay is passed to the reason table
- **THEN** each returns non-empty Chinese text and an unknown code returns the code itself
  Verify: `node scripts/vtest.mjs src/ui/lib "every engine rejection has Chinese text"`

#### Scenario: Rejection shows under the buttons
- **WHEN** placing an order is rejected with `risk-over-limit`
- **THEN** the order panel shows 超過每筆風險上限 under the buttons
  Verify: `node scripts/vtest.mjs src/ui/components "rejection reason shows under the buttons"`

#### Scenario: Pressing buy twice opens one position
- **WHEN** the user presses B twice on the same tick
- **THEN** one trade exists and the reason for the second press says a position is already open
  Verify: `node_modules/.bin/playwright test e2e/trading.e2e.ts -g "pressing buy twice opens one position"`

### Requirement: Position, account and trades
While a position is open the panel SHALL show side, quantity, entry, stop, target, unrealised PnL in money and R, flatten and move-stop-to-entry, and buy and sell SHALL be disabled with the reason. The account panel SHALL show balance, equity, floor, room to floor, day PnL against the daily limit, trades against the daily maximum and profit progress. The trades table SHALL list today's trades with time, side, qty, entry, exit, points, PnL, R and exit reason. Up and down SHALL carry ▲▼ or +/− besides colour, and the colour convention SHALL follow the setting (default red up).

#### Scenario: Position panel and disabled orders
- **WHEN** the session holds a long position
- **THEN** the position panel shows its values and the buy and sell buttons are disabled with 已有部位
  Verify: `node scripts/vtest.mjs src/ui/components "holding a position disables new orders"`

#### Scenario: Account panel values equal the engine
- **WHEN** the account panel renders a session after a losing trade
- **THEN** balance, floor, room and day PnL equal the session's challenge values and day realised PnL
  Verify: `node scripts/vtest.mjs src/ui/components "account panel shows engine values"`

#### Scenario: Trades table rows
- **WHEN** the table renders two closed trades and one open
- **THEN** it shows three rows with PnL signs, R to two decimals and the exit reasons 停損, 停利, 持倉中
  Verify: `node scripts/vtest.mjs src/ui/components "trades table lists today's trades"`

#### Scenario: Colour convention follows the setting
- **WHEN** the setting changes from 紅漲綠跌 to 綠漲紅跌
- **THEN** a positive PnL cell switches from the red token to the green token and keeps its ▲ sign
  Verify: `node scripts/vtest.mjs src/ui/components "colour convention follows the setting"`

### Requirement: Rule states are visible without dialogs
Room to floor at or below 25 % of max loss SHALL turn its row amber and mark the top bar; a locked day SHALL replace the order panel with the lock reason and a button to close and review; a failed challenge SHALL turn the status red, stop playback and replace the order panel with the failure and a link to the settlement. None of these SHALL open a modal dialog.

#### Scenario: Warning at 25 percent room
- **WHEN** the account panel renders a session whose room is 25 % of max loss
- **THEN** the room row has the warning state and the top bar shows the warning mark
  Verify: `node scripts/vtest.mjs src/ui/components "warns at 25 percent room"`

#### Scenario: Locked day replaces the order panel
- **WHEN** the session is locked by the daily limit
- **THEN** the order panel shows 今日已鎖定 with the reason and a 收盤並檢討 button
  Verify: `node scripts/vtest.mjs src/ui/components "locked day replaces the order panel"`

#### Scenario: Breach in the page
- **WHEN** a fixture day drives equity to the floor during playback
- **THEN** the status shows 失敗, playback stops and the order panel links to the settlement, with no dialog
  Verify: `node_modules/.bin/playwright test e2e/trading.e2e.ts -g "breach stops the day and shows failure"`

### Requirement: Chart
The chart SHALL draw one- or five-minute candles from the played ticks with a right price axis, entry, stop and target lines (solid, dashed, dotted) for the open position, and a numbered marker for each entry and exit. Times SHALL show HH:MM only.

#### Scenario: Lines and markers for a position
- **WHEN** the user opens a position with a stop and a target and later it exits
- **THEN** the chart reports lines entry, stop and target while open, none after exit, and two markers
  Verify: `node_modules/.bin/playwright test e2e/trading.e2e.ts -g "chart draws position lines and markers"`

#### Scenario: Timeframe switch
- **WHEN** the user switches from 1分 to 5分 after twelve one-minute bars
- **THEN** the chart reports three bars
  Verify: `node_modules/.bin/playwright test e2e/trading.e2e.ts -g "timeframe switch rebuilds bars"`

### Requirement: Clocks
The top bar SHALL show exchange time; when the instrument's time zone is not Asia/Taipei it SHALL also show Taiwan time, converted with the real date (never displayed).

#### Scenario: MNQ shows two clocks across DST
- **WHEN** `clocks` runs for MNQ at 09:30 on a date in July and a date in January
- **THEN** it returns exchange 09:30:00 with Taiwan 21:30:00 in July and 22:30:00 in January
  Verify: `node scripts/vtest.mjs src/ui/lib "MNQ shows exchange and Taiwan time across DST"`

#### Scenario: MTX shows one clock
- **WHEN** `clocks` runs for MTX
- **THEN** it returns an exchange time and `taiwan: null`
  Verify: `node scripts/vtest.mjs src/ui/lib "MTX shows one clock"`

