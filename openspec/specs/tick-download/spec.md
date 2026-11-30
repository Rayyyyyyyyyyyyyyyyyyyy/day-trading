# tick-download Specification

## Purpose
TBD - created by archiving change practice-engine. Update Purpose after archive.
## Requirements
### Requirement: Download TAIFEX daily tick files
`scripts/fetch_taifex.py` SHALL list the CSV zip links on the TAIFEX「前30個交易日期貨每筆成交資料」page, download each trading day not yet in `data/index.json`, decode the Big5 CSV, and keep only the configured product (default `MTX`). Tests SHALL inject the page and zip bytes; no test touches the network.

#### Scenario: Parse the download page
- **WHEN** the page HTML contains links `Dailydownload/DailydownloadCSV/Daily_2026_11_27.zip` and `Daily_2026_11_30.zip`
- **THEN** the script yields the trading dates 2026-11-27 and 2026-11-30 with their full URLs
  Verify: `python3 -m unittest scripts.test_fetch_taifex.FetchTaifexTest.test_lists_csv_links`

#### Scenario: Decode a Big5 file and keep one product
- **WHEN** a hand-written Big5 CSV with the TAIFEX header holds MTX, TX and TMF rows with right-padded fields
- **THEN** only MTX rows are kept, fields are stripped, and each tick becomes `[ms from 00:00 of the trading date (night-session ticks of the previous evening are negative), price, raw B+S volume]`
  Verify: `python3 -m unittest scripts.test_fetch_taifex.FetchTaifexTest.test_parses_big5_product_rows`

#### Scenario: Pick the near-month contract
- **WHEN** a day holds monthly contracts `202612` and `202701`, a weekly `202612W1` and a spread `202612/202701`
- **THEN** the day file keeps only the monthly contract with the most day-session ticks (with no day-session tick: the most ticks overall)
  Verify: `python3 -m unittest scripts.test_fetch_taifex.FetchTaifexTest.test_picks_busiest_monthly_contract`

### Requirement: Store one hidden-date file per trading day
Each trading day SHALL be written to `data/days/<id>.json` with a random 12-hex-character id and `{id, symbol, contract, ticks}`; the real date SHALL appear only in `data/index.json`, whose entry holds `{id, date, contract, open, high, low, close, rangePts, volume, flags}` computed over the day session 08:45:00–13:45:00 inclusive; on a `no-day-session` day those fields are `null`.

#### Scenario: Day file hides the date
- **WHEN** one trading day is stored
- **THEN** the day file name and JSON text contain none of `2026-11-27`, `20261127`, `2026/11/27` or an epoch timestamp of that day (no number ≥ 10^12), and the index entry maps the id to the date
  Verify: `python3 -m unittest scripts.test_fetch_taifex.FetchTaifexTest.test_day_file_hides_date`

#### Scenario: Index summarises the day session only
- **WHEN** a day has night-session ticks at 15:00 the previous day and day-session ticks from 08:45 to 13:44:59
- **THEN** the index open, high, low, close, rangePts and volume come from the day-session ticks only, while the day file keeps every tick
  Verify: `python3 -m unittest scripts.test_fetch_taifex.FetchTaifexTest.test_index_uses_day_session`

#### Scenario: Flag abnormal days
- **WHEN** one day has no day-session tick, one ends its day session at 13:30, and one picks a different contract from the previous indexed day
- **THEN** their flags are `no-day-session`, `short-session` and `contract-change` respectively, where the previous day is the indexed day with the latest earlier date, and flags are recomputed for the whole index on every run
  Verify: `python3 -m unittest scripts.test_fetch_taifex.FetchTaifexTest.test_flags_abnormal_days`

### Requirement: Incremental and safe updates
A run SHALL read today's date in Asia/Taipei (injectable in tests) and download only trading dates before today, so a file whose day session is unfinished or not yet published is never indexed. A second run SHALL download only such dates missing from the index. A file that fails to parse SHALL stop the run with a non-zero exit and a message naming the file and line, leaving existing data untouched.

#### Scenario: Second run downloads only missing days
- **WHEN** the index already holds 2026-11-27 and the page lists 2026-11-27 and 2026-11-30
- **THEN** only 2026-11-30 is fetched
  Verify: `python3 -m unittest scripts.test_fetch_taifex.FetchTaifexTest.test_skips_indexed_dates`

#### Scenario: Today's file is never fetched
- **WHEN** the page lists 2026-11-27 and 2026-11-30 and the run's date in Asia/Taipei is 2026-11-30 (at 09:47, and separately at 15:00)
- **THEN** both runs fetch only 2026-11-27 and the index holds no 2026-11-30 entry
  Verify: `python3 -m unittest scripts.test_fetch_taifex.FetchTaifexTest.test_skips_today`

#### Scenario: Malformed file leaves data untouched
- **WHEN** a downloaded CSV has a row with a non-numeric price
- **THEN** the run exits non-zero naming the file and line, and `data/index.json` and `data/days/` are byte-identical to before
  Verify: `python3 -m unittest scripts.test_fetch_taifex.FetchTaifexTest.test_malformed_file_changes_nothing`

