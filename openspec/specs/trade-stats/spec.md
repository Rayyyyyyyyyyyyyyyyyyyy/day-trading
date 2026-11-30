# trade-stats Specification

## Purpose
TBD - created by archiving change practice-engine. Update Purpose after archive.
## Requirements
### Requirement: Trade statistics
`computeStats(trades, startBalance)` SHALL return count, winRate (pnl > 0 ÷ count), avgWin, avgLoss, expectancy (mean R), profitFactor (sum of wins ÷ |sum of losses|), maxDrawdown (largest peak-to-trough fall of the closed-trade balance curve starting at startBalance) and longestLosingStreak (consecutive pnl < 0; any pnl ≥ 0 ends a streak). Ratios with a zero denominator SHALL be `null`.

#### Scenario: Four trades
- **WHEN** trades have pnl 300, −100, −200, 500 and R 1.5, −0.5, −1, 2.5 with start 50000
- **THEN** count 4, winRate 0.5, avgWin 400, avgLoss −150, expectancy 0.625, profitFactor 8/3, maxDrawdown 300, longestLosingStreak 2
  Verify: `node scripts/vtest.mjs src/stats "computes the core statistics"`

#### Scenario: No trades and no losses
- **WHEN** there are no trades, and separately only winning trades
- **THEN** the first has count 0 and every ratio `null`; the second has profitFactor `null` and longestLosingStreak 0
  Verify: `node scripts/vtest.mjs src/stats "zero denominators give null"`

#### Scenario: Breakeven ends a losing streak
- **WHEN** trades have pnl −100, 0, −100
- **THEN** longestLosingStreak is 1 and winRate is 0
  Verify: `node scripts/vtest.mjs src/stats "breakeven ends a losing streak"`

### Requirement: Equity curve with the floor
`equityCurve(trades, startBalance)` SHALL return one point per closed trade, in exit order, `{day, t, balance, floor}`, where balance is startBalance plus the cumulative PnL and floor is the trade's `floorAtExit` (recorded by `day` when the trade closes).

#### Scenario: Curve carries the floor in effect
- **WHEN** start 50000, two day-1 trades of PnL 1000 and 500 with floorAtExit 48000, and one day-2 trade of PnL −200 with floorAtExit 49500
- **THEN** the points are balance 51000 / floor 48000, 51500 / 48000, 51300 / 49500
  Verify: `node scripts/vtest.mjs src/stats "equity curve carries the floor in effect"`

