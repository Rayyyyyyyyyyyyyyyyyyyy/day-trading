# practice-day Specification

## Purpose
TBD - created by archiving change practice-engine. Update Purpose after archive.
## Requirements
### Requirement: Run one practice day
`createDay(challenge, dayFile, instrument)` SHALL start a day from the session ticks; `step(session)` SHALL play the next tick through the broker and then the rules; `act(session, action)` SHALL apply `place`, `flatten` or `moveStopToEntry` on the last played tick, and SHALL refuse with `no-tick` before the first `step`. On each tick `step` SHALL run the broker (stop, then target), then the rules (breach first, then the daily limit; each flattens an open position and applies even when already flat), then, on the flat tick or the last tick, flatten an open position with reason `flat`; after that `closeDay` and `closeDay` SHALL record the day `{day, pnl, eodBalance, locked}` and update the challenge. A `failed` or `passed` challenge SHALL refuse new days.

#### Scenario: Scripted day matches the hand calculation
- **WHEN** the hand-written fixture day `test/fixtures/scripted-day.json` (MTX, 小台 50K 練習, documented beside the test) is played with its scripted actions to the end
- **THEN** every trade's exit price, reason, PnL, R and floorAtExit, the day's pnl and eodBalance, the floor after close and the statistics equal the hand-calculated values written in the test
  Verify: `node scripts/vtest.mjs test "scripted day matches the hand calculation"`

#### Scenario: Open position is flattened at flat time
- **WHEN** a position whose stop and target are not hit is still open when the flat tick at 13:40:30 is played
- **THEN** it exits at that tick's price minus slippage with reason `flat`, and no later tick is played
  Verify: `node scripts/vtest.mjs test "flattens at flat time"`

#### Scenario: Breach ends the challenge mid-day
- **WHEN** a scripted day drives equity to the floor
- **THEN** the position exits with reason `breach`, the challenge is `failed`, further actions are refused, and creating another day is refused
  Verify: `node scripts/vtest.mjs test "breach ends the challenge"`

#### Scenario: Daily limit locks the rest of the day
- **WHEN** a scripted day hits the daily loss limit and then tries to place an order
- **THEN** the order is refused with `day-locked`, the day is recorded with `locked: true`, and the next day accepts orders
  Verify: `node scripts/vtest.mjs test "daily limit locks the rest of the day"`

#### Scenario: Same inputs, same result
- **WHEN** the scripted day is run twice
- **THEN** both runs produce deeply equal challenge states
  Verify: `node scripts/vtest.mjs test "a day is deterministic"`

