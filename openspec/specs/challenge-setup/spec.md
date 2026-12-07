# challenge-setup Specification

## Purpose
TBD - created by archiving change practice-ui. Update Purpose after archive.
## Requirements
### Requirement: Start a challenge
Without an active challenge the 考核 tab SHALL offer instrument (MTX; MNQ disabled with 尚無 MNQ 資料), a rule set prefilled from the instrument's presets with every field editable, personal rules (risk per trade, daily loss limit, trades per day), practice length (完整日盤 or 開盤 90 分鐘) and the colour convention, and SHALL start the challenge with `newChallenge`.

#### Scenario: Presets follow the instrument
- **WHEN** the preset list is asked for MTX and for MNQ
- **THEN** MTX gives 小台 50K 練習 and MNQ gives Topstep 50K and Apex 50K EOD
  Verify: `node scripts/vtest.mjs src/ui/lib "presets follow the instrument"`

#### Scenario: Ninety-minute practice sets the flat time
- **WHEN** the setup builds a rule set for MTX with 開盤 90 分鐘 and with 完整日盤
- **THEN** `flatTime` is 10:15 for the first and absent for the second
  Verify: `node scripts/vtest.mjs src/ui/lib "ninety-minute practice sets flat time"`

#### Scenario: The form starts a challenge
- **WHEN** the user edits the profit target and risk per trade and submits the form
- **THEN** the store holds an active challenge with those values and MNQ cannot be chosen
  Verify: `node scripts/vtest.mjs src/ui/components "setup form starts a challenge with edited rules"`

### Requirement: Days come from unused data
Each new day SHALL be picked with `pickDay` from index entries not yet used in this challenge, seeded from the challenge id and day number. When none remain the tab SHALL say the data is used up and show the fetch command.

#### Scenario: Only unused days are picked
- **WHEN** a challenge has used two of three index entries
- **THEN** the picker returns the third, and returns none once all three are used
  Verify: `node scripts/vtest.mjs src/ui/lib "picks only unused days and reports exhaustion"`

### Requirement: Progress, settlement and no do-overs
With an active challenge the tab SHALL show progress (days, balance, floor, profit against target, consistency) and 開始下一天 when the review gate allows. When the challenge is passed or failed it SHALL show a settlement report (result, reason, statistics) and offer only 開新考核; no day can be replayed.

#### Scenario: A whole challenge runs to a pass
- **WHEN** the user starts a challenge with a small target over the fixture days, trades, closes, reviews and starts the next day until the target and minimum days are met
- **THEN** the status becomes 通過 and the settlement report is shown
  Verify: `node_modules/.bin/playwright test e2e/challenge.e2e.ts -g "a challenge runs to a pass"`

#### Scenario: A breach ends in a failed settlement
- **WHEN** the floor is breached during a day
- **THEN** the 考核 tab shows the failed settlement and only 開新考核, and no button starts another day
  Verify: `node_modules/.bin/playwright test e2e/challenge.e2e.ts -g "a breach ends in a failed settlement"`

