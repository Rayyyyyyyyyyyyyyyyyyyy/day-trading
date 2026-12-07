# day-review Specification

## Purpose
TBD - created by archiving change practice-ui. Update Purpose after archive.
## Requirements
### Requirement: Review after the close
When the day closes the app SHALL switch to the 檢討 tab, show the day's PnL, closing balance, new floor, whether it was locked, and reveal the real date from the index. Each trade of the day SHALL take tags: setup, followed rules (yes/no), emotion and note, saved in `trade.tags`.

#### Scenario: Closing the day opens review with the real date
- **WHEN** playback reaches the flat time of a fixture day
- **THEN** the 檢討 tab is shown with the fixture date and the day's PnL
  Verify: `node_modules/.bin/playwright test e2e/review.e2e.ts -g "closing the day opens review with the real date"`

#### Scenario: Tags are saved to the trade
- **WHEN** the user sets setup, followed rules, emotion and note on a trade
- **THEN** the store's trade has those values in `tags` and they survive a reload
  Verify: `node_modules/.bin/playwright test e2e/review.e2e.ts -g "tags are saved to the trade"`

### Requirement: The next day needs a review
開始下一天 SHALL stay disabled until every trade of the closed day has followed rules answered; a day without trades needs no answer.

#### Scenario: Gate on followed rules
- **WHEN** `canStartNextDay` runs for a day with two trades of which one is answered, then both, and for a day with none
- **THEN** it returns false, then true, and true for the empty day
  Verify: `node scripts/vtest.mjs src/ui/lib "next day requires followed rules on every trade"`

#### Scenario: Button follows the gate
- **WHEN** the review page renders a day with one unanswered trade and the user answers it
- **THEN** 開始下一天 is disabled before and enabled after
  Verify: `node scripts/vtest.mjs src/ui/components "next day button follows the review gate"`

