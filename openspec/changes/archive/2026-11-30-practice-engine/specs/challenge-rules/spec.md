## ADDED Requirements

Examples use Topstep 50K (start 50000, target 3000, maxLoss 2000, eod, floorLockAt 50000, dailyLossLimit 1000, consistencyRatio 0.55, minDays 2, maxContracts 50) and MTX (pointValue 50, tickSize 1, feePerSide 50, slippageTicks 1) unless stated.

### Requirement: Suggested position size includes costs
`suggestQty(instrument, riskBudget, stopPts, maxContracts)` SHALL return min(⌊riskBudget ÷ perContractRisk⌋, maxContracts) with perContractRisk = stopPts × pointValue + 2 × slippageTicks × tickSize × pointValue + 2 × feePerSide. A result of 0 SHALL carry the reason `stop-too-wide` and SHALL NOT be raised to 1.

#### Scenario: Size from risk budget
- **WHEN** riskBudget 5000 and stop 20 points on MTX, with maxContracts 50 and then 3
- **THEN** perContractRisk is 1200 and the result is 4, then 3
  Verify: `node scripts/vtest.mjs src/rules "suggestQty includes slippage and fees"`

#### Scenario: Stop too wide
- **WHEN** riskBudget 5000 and stop 120 points on MTX
- **THEN** the result is 0 with reason `stop-too-wide`
  Verify: `node scripts/vtest.mjs src/rules "suggestQty returns zero for a too-wide stop"`

### Requirement: Maximum loss floor
The floor SHALL be min(max(start − maxLoss, peak − maxLoss), floorLockAt) (no lock when floorLockAt is absent). For `eod` the peak SHALL be the highest end-of-day balance and SHALL only move in `closeDay`; for `intraday` the peak SHALL be the highest equity including unrealized PnL, updated on every tick. Equity (balance + unrealized) ≤ floor SHALL be a breach: the position is flattened with reason `breach` and the challenge becomes `failed`.

#### Scenario: Floor trails and locks
- **WHEN** the peak is 50000, then 51500, then 53000
- **THEN** the floor is 48000, then 49500, then 50000
  Verify: `node scripts/vtest.mjs src/rules "floor trails the peak and locks"`

#### Scenario: EOD floor ignores intraday highs
- **WHEN** an eod rule set sees intraday equity reach 51000 and the day closes at 50800
- **THEN** the floor stays 48000 during the day and becomes 48800 after `closeDay`; an intraday rule set with the same ticks moves the floor to 49000 during the day
  Verify: `node scripts/vtest.mjs src/rules "eod and intraday floors differ"`

#### Scenario: Touching the floor exactly is a breach
- **WHEN** equity equals the floor 48000, and separately equity is 48000.5
- **THEN** the first is a breach and the challenge is `failed`; the second is not
  Verify: `node scripts/vtest.mjs src/rules "equity equal to the floor breaches"`

#### Scenario: Floor warning at 25 percent
- **WHEN** equity is 48500 with floor 48000, and separately 48500.5
- **THEN** the first raises the warning (room 500 ≤ 25% of maxLoss) and the second does not
  Verify: `node scripts/vtest.mjs src/rules "warns when room to floor is a quarter of max loss"`

### Requirement: Daily loss limit and personal limits
Day PnL (realized + unrealized) ≤ −min(ruleSet.dailyLossLimit, personal.dailyLossLimit) SHALL flatten with reason `daily-limit` and lock new orders until the next day; the challenge stays `active`. `canPlace` SHALL refuse with `max-contracts` when qty > maxContracts, with `trades-limit` once the trades opened that day reach personal.maxTradesPerDay, with `risk-over-limit` when qty × perContractRisk exceeds personal.riskPerTrade, and with `day-locked` while the day is locked.

#### Scenario: Stricter daily limit wins
- **WHEN** the rule set limit is 1000 and the personal limit 800, and day PnL reaches −800, and separately −799.5
- **THEN** −800 flattens with `daily-limit` and locks the day with the challenge still `active`; −799.5 does nothing
  Verify: `node scripts/vtest.mjs src/rules "the stricter daily loss limit applies"`

#### Scenario: Personal trade count and risk caps
- **WHEN** maxTradesPerDay is 3 and three trades are done, and separately riskPerTrade is 2000 and an order of 2 MTX with stop 20 points is checked
- **THEN** the fourth order is refused with `trades-limit`, and the 2-lot order (risk 2400) is refused with `risk-over-limit`
  Verify: `node scripts/vtest.mjs src/rules "personal caps refuse orders"`

### Requirement: Passing the challenge
At `closeDay`, the challenge SHALL become `passed` when profit (balance − start) ≥ target, bestDay < consistencyRatio × profit (skipped when no ratio), and the count of days with at least one trade ≥ minDays. When profit ≥ target but consistency fails, `closeDay` SHALL report the smallest extra profit, in cents, that makes bestDay < ratio × profit.

#### Scenario: Pass
- **WHEN** two trading days end with profit 3100 and best day 1600
- **THEN** the challenge is `passed`
  Verify: `node scripts/vtest.mjs src/rules "passes when target, consistency and days hold"`

#### Scenario: Consistency exactly at the ratio fails
- **WHEN** profit is 3000 and best day 1650 (exactly 55%)
- **THEN** the challenge stays `active` and needs 0.01 more
  Verify: `node scripts/vtest.mjs src/rules "consistency exactly at the ratio is not a pass"`

#### Scenario: Amount still needed
- **WHEN** profit is 3000 and best day 1700
- **THEN** it needs 90.91 more
  Verify: `node scripts/vtest.mjs src/rules "reports the profit still needed for consistency"`

#### Scenario: Not enough days
- **WHEN** Topstep 50K without consistencyRatio closes one trading day at profit 3200, then a day with no trade, then a day with one trade of PnL 0
- **THEN** the challenge stays `active` after the first two days and is `passed` after the third
  Verify: `node scripts/vtest.mjs src/rules "needs the minimum number of trading days"`

### Requirement: Built-in rule sets and instruments
The engine SHALL ship the rule sets Topstep 50K, Apex 50K EOD and 小台 50K 練習 and the instruments MTX and MNQ with the values in `design.md`; 小台 50K 練習 SHALL equal Topstep 50K with every money amount × 25.

#### Scenario: Presets hold their values
- **WHEN** the presets are read
- **THEN** each holds the values in `design.md`, and 小台 50K 練習 has start 1250000, target 75000, maxLoss 50000, floorLockAt 1250000, dailyLossLimit 25000
  Verify: `node scripts/vtest.mjs src/rules "presets hold their values"`
