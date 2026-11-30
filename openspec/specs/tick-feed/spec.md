# tick-feed Specification

## Purpose
TBD - created by archiving change practice-engine. Update Purpose after archive.
## Requirements
### Requirement: Pick a practice day by seed
`pickDay(index, seed, exclude)` SHALL filter out days carrying an excluded flag (default: `no-day-session`, `short-session`, `contract-change`), then return the id at ⌊mulberry32(seed)() × n⌋ of the remaining n days in index order, or `null` when none remain.

#### Scenario: Same seed, same day
- **WHEN** `pickDay` is called twice with the same index and seed 42
- **THEN** both calls return the same id, and some other seed returns a different id on a 10-day index
  Verify: `node scripts/vtest.mjs src/feed "pickDay is deterministic per seed"`

#### Scenario: Flagged days are never picked
- **WHEN** the index has 5 days and 4 carry `short-session`
- **THEN** seeds 0 to 99 all return the unflagged day
  Verify: `node scripts/vtest.mjs src/feed "pickDay skips flagged days"`

### Requirement: Play the session's ticks in order
`sessionTicks(day, instrument)` SHALL return, in time order, `{t, p, v}` ticks with `sessionStart ≤ t < flatTime` followed by the first tick at or after `flatTime` (the flat tick), if any. `t` is the day file's offset from 00:00 of the trading date.

#### Scenario: Night ticks are not played
- **WHEN** an MTX day file holds ticks at 15:00 the previous evening, 08:44:59, 08:45:00, 13:39:59, 13:40:30 and 13:44:00
- **THEN** `sessionTicks` returns only the 08:45:00, 13:39:59 and 13:40:30 ticks
  Verify: `node scripts/vtest.mjs src/feed "sessionTicks keeps the session window"`

### Requirement: Build bars from ticks
`buildBars(ticks, minutes, sessionStart)` SHALL return bars `{t, o, h, l, c, v}` whose `t` is the bar's start offset, sessionStart + k × minutes, with open the first tick, close the last, high and low the extremes, and `v` the sum of tick volumes. A bar SHALL exist only for intervals with at least one tick.

#### Scenario: One-minute bars match their ticks
- **WHEN** ticks at 08:45:05 (100), 08:45:40 (103), 08:45:59 (99), 08:46:10 (101) with volume 2 each are built into 1-minute bars
- **THEN** there are two bars: 08:45 `{o:100,h:103,l:99,c:99,v:6}` and 08:46 `{o:101,h:101,l:101,c:101,v:2}`
  Verify: `node scripts/vtest.mjs src/feed "buildBars aggregates one-minute bars"`

#### Scenario: Five-minute bars equal merged one-minute bars
- **WHEN** a session's ticks are built into 5-minute bars
- **THEN** each 5-minute bar equals the merge of the 1-minute bars inside it
  Verify: `node scripts/vtest.mjs src/feed "five-minute bars merge one-minute bars"`

