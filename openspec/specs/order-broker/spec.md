# order-broker Specification

## Purpose
TBD - created by archiving change practice-engine. Update Purpose after archive.
## Requirements
### Requirement: Market orders with a mandatory stop
`placeMarket` SHALL fill at the current tick price + side × slippageTicks × tickSize, SHALL require a stop given in points or as a price, and SHALL accept an optional target in points or in R. An order without a stop (`stop-required`), with stop points ≤ 0 or not a multiple of tickSize or a stop price not on the losing side (`bad-stop`), or placed while a position is open (`position-open`), SHALL be rejected and leave the state unchanged. A target SHALL fill at its price even when a tick gaps beyond it.

#### Scenario: Long market fill with slippage
- **WHEN** a long 2 MTX order with stop 20 points is placed on a tick at 20000
- **THEN** the position opens at 20001 with stop 19981 and 1R = 2000
  Verify: `node scripts/vtest.mjs src/broker "long market fill adds slippage"`

#### Scenario: Short stop given as a price
- **WHEN** a short 1 MTX order with stop price 20019 is placed on a tick at 20000
- **THEN** the position opens at 19999 with stop 20019 and 1R = 1000
  Verify: `node scripts/vtest.mjs src/broker "short order takes a stop price"`

#### Scenario: Orders without a stop or while in a position are rejected
- **WHEN** an order without a stop is placed, and separately a second order is placed while a position is open
- **THEN** both are rejected with reasons `stop-required` and `position-open`, and the state is unchanged
  Verify: `node scripts/vtest.mjs src/broker "rejects orders without stop or with an open position"`

### Requirement: Stops and targets trigger on ticks
`onTick` SHALL check the stop before the target. A triggered stop SHALL fill at the worse of the stop and the tick price, minus side × slippage; a triggered target SHALL fill at the target price. PnL SHALL be (exit − entry) × side × pointValue × qty − 2 × feePerSide × qty, rounded to 0.01, and R = PnL ÷ 1R.

#### Scenario: Stop hit exactly
- **WHEN** the long 2 at 20001 with stop 19981 sees a tick at 19981
- **THEN** it exits at 19980 with reason `stop`, PnL −2300 and R −1.15
  Verify: `node scripts/vtest.mjs src/broker "stop fills at stop minus slippage"`

#### Scenario: Gap through the stop
- **WHEN** the same position sees its next tick at 19975
- **THEN** it exits at 19974 with reason `stop`, PnL −2900 and R −1.45
  Verify: `node scripts/vtest.mjs src/broker "gap through stop fills at the gap price"`

#### Scenario: Target in R
- **WHEN** a long 2 at 20001 with stop 19981 and target 2R sees a tick at 20041
- **THEN** it exits at 20041 with reason `target`, PnL 3800 and R 1.9
  Verify: `node scripts/vtest.mjs src/broker "target in R fills at the target price"`

### Requirement: Manual position management
`flatten` SHALL close the position at the tick price − side × slippage with the given reason. `moveStopToEntry` SHALL set the stop to the entry price and leave 1R unchanged for R reporting.

#### Scenario: Manual flatten
- **WHEN** the long 2 at 20001 is flattened on a tick at 20010
- **THEN** it exits at 20009 with reason `manual` and PnL 600
  Verify: `node scripts/vtest.mjs src/broker "flatten exits with slippage"`

#### Scenario: Move stop to entry
- **WHEN** the long 2 at 20001 moves its stop to entry and then sees a tick at 20001
- **THEN** it exits at 20000 with reason `stop`, PnL −300, and R computed against the original 1R of 2000 (−0.15)
  Verify: `node scripts/vtest.mjs src/broker "stop moved to entry keeps the original 1R"`

### Requirement: Instrument is a parameter
The broker SHALL take pointValue, tickSize, fee and slippage from the instrument passed in, with no instrument-specific constants.

#### Scenario: MNQ quarter-point ticks
- **WHEN** with MNQ (pointValue 2, tickSize 0.25, feePerSide 0.5, slippageTicks 1) a long 3 with stop 10 points is placed on a tick at 18000.25 and flattened on a tick at 18010
- **THEN** entry is 18000.5, exit is 18009.75 and PnL is 52.5
  Verify: `node scripts/vtest.mjs src/broker "MNQ quarter-point ticks"`

