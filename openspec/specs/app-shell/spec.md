# app-shell Specification

## Purpose
TBD - created by archiving change practice-ui. Update Purpose after archive.
## Requirements
### Requirement: Dev server serves local data only in development
The dev server SHALL serve files under `DATA_DIR` (default `data`) at `/data/*` and SHALL refuse paths that leave that directory. `vite build` output SHALL contain no file from `DATA_DIR`.

#### Scenario: Data files are served and traversal is refused
- **WHEN** `/data/index.json` and `/data/../package.json` are requested from the data middleware
- **THEN** the first returns the index JSON and the second returns 404
  Verify: `node scripts/vtest.mjs src/ui/dev "serves data files and blocks traversal"`

#### Scenario: Build output carries no data
- **WHEN** `vite build` runs with a `DATA_DIR` holding an index and a day file
- **THEN** the output directory contains neither `index.json` nor any day file
  Verify: `node scripts/vtest.mjs src/ui/dev "build output has no data"`

### Requirement: Empty, loading and failed data states
With no index or an empty index the trading tab SHALL show the command `python3 scripts/fetch_taifex.py` instead of a chart. While a day file loads the chart area SHALL show a skeleton and playback SHALL be disabled. A failed load SHALL show an error with a retry button that loads the day again.

#### Scenario: No data shows the fetch command
- **WHEN** `/data/index.json` returns 404
- **THEN** the trading tab shows `python3 scripts/fetch_taifex.py` and no chart
  Verify: `node_modules/.bin/playwright test e2e/shell.e2e.ts -g "shows the fetch command when there is no data"`

#### Scenario: Loading shows a skeleton
- **WHEN** the day file response is delayed
- **THEN** a skeleton is visible and the play button is disabled until the file arrives
  Verify: `node_modules/.bin/playwright test e2e/shell.e2e.ts -g "shows a skeleton while the day file loads"`

#### Scenario: A failed load can be retried
- **WHEN** the day file request fails once and the user presses retry
- **THEN** an error with a retry button is shown, and after retry the chart appears
  Verify: `node_modules/.bin/playwright test e2e/shell.e2e.ts -g "recovers from a failed day load"`

### Requirement: State survives a reload
The app SHALL save settings, challenge and session (without ticks) to localStorage key `day-trading:v1` and, on load, SHALL refetch the day file by `dayId`, restore the ticks and resume paused at the same tick.

#### Scenario: Persisted state drops ticks and restores them
- **WHEN** a session is serialised and restored with the same day file
- **THEN** the saved JSON has no ticks and the restored session equals the original
  Verify: `node scripts/vtest.mjs src/ui/lib "persisted state drops ticks and restores them"`

#### Scenario: Reload resumes at the same tick
- **WHEN** the user plays, places an order, pauses and reloads the page
- **THEN** the clock, position, balance and trades are the same as before and playback is paused
  Verify: `node_modules/.bin/playwright test e2e/shell.e2e.ts -g "reload restores the same tick"`

### Requirement: Tabs and keyboard
The top bar SHALL offer the tabs 交易, 檢討, 統計, 考核. Space SHALL toggle play, B buy, S sell, F flatten and ArrowRight step one bar; none of these SHALL act while focus is in an input, select or textarea, and Escape SHALL leave such a field. After an order is rejected for its stop, focus SHALL land on the stop input.

#### Scenario: Shortcuts drive the day
- **WHEN** the user types a stop of 30 in the stop input, presses Escape to leave it, then presses Space, B, F and ArrowRight on the trading tab
- **THEN** playback toggles, a long position opens, it is flattened, and the clock moves to the next bar
  Verify: `node_modules/.bin/playwright test e2e/shell.e2e.ts -g "shortcuts drive play order flatten and next bar"`

#### Scenario: Typing does not trigger shortcuts
- **WHEN** focus is in the note field of the review tab and the user types "bsf "
- **THEN** no order is placed, nothing is flattened and playback does not change
  Verify: `node_modules/.bin/playwright test e2e/shell.e2e.ts -g "shortcuts do not fire while typing"`

#### Scenario: Focus lands on the stop input after a stop rejection
- **WHEN** the stop input is empty and the user presses B
- **THEN** the reason 停損必填 is shown and the stop input has focus
  Verify: `node_modules/.bin/playwright test e2e/shell.e2e.ts -g "focus lands on the stop input after a stop rejection"`

