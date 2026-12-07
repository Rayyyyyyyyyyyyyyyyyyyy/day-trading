# stats-page Specification

## Purpose
TBD - created by archiving change practice-ui. Update Purpose after archive.
## Requirements
### Requirement: Statistics and equity curve
The 統計 tab SHALL show count, win rate, average win and loss, expectancy in R, profit factor, max drawdown and longest losing streak from `computeStats`, null values as —, an equity curve with the floor in effect from `equityCurve`, and a list of days. Before the first closed trade it SHALL say that statistics appear after the first trade.

#### Scenario: Seven statistics from the engine
- **WHEN** the stats page renders a challenge with four closed trades
- **THEN** each of the seven values equals `computeStats` formatted, and a zero denominator shows —
  Verify: `node scripts/vtest.mjs src/ui/components "stats page shows the engine statistics"`

#### Scenario: Empty statistics teach
- **WHEN** the stats page renders a challenge with no closed trade
- **THEN** it shows the empty message and no curve
  Verify: `node scripts/vtest.mjs src/ui/components "stats page empty state"`

#### Scenario: Equity curve with floor
- **WHEN** the user opens 統計 after two closed trades in the page
- **THEN** the curve reports two points for equity and two for the floor, one per closed trade as `equityCurve` gives
  Verify: `node_modules/.bin/playwright test e2e/challenge.e2e.ts -g "equity curve shows equity and floor"`

