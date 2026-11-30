import io
import json
import os
import sys
import tempfile
import unittest
import zipfile
from datetime import date

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import fetch_taifex  # noqa: E402

HEADER = "成交日期,商品代號,到期月份(週別),成交時間,成交價格,成交數量(B+S),近月價格,遠月價格,開盤集合競價"
BASE = "https://www.taifex.com.tw/file/taifex/Dailydownload/DailydownloadCSV/"


def row(d, product, contract, hhmmss, price, vol):
    # real files right-pad the first three fields
    return f"{d},{product:<7},{contract:<10},{hhmmss},{price},{vol},-,-,"


def csv_bytes(rows):
    return ("\r\n".join([HEADER + " "] + rows) + "\r\n").encode("big5")


def zip_bytes(name, data):
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w") as z:
        z.writestr(name, data)
    return buf.getvalue()


def page(dates):
    links = "".join(
        f'<a href="/file/taifex/Dailydownload/DailydownloadCSV/Daily_{d.replace("-", "_")}.zip">x</a>'
        f'<a href="/file/taifex/Dailydownload/Daily_{d.replace("-", "_")}.zip">rpt</a>'
        for d in dates
    )
    return f"<html>{links}</html>".encode("utf-8")


def day_rows(d, contract="202612", end="134459", price0=100):
    """Night tick the evening before, then day ticks 08:45:00..end."""
    prev = {"2026-11-27": "20261126", "2026-11-30": "20261127"}[d]
    cur = d.replace("-", "")
    return [
        row(prev, "MTX", contract, "150000", price0 - 50, 3),
        row(cur, "MTX", contract, "084500", price0, 2),
        row(cur, "MTX", contract, "090000", price0 + 5, 4),
        row(cur, "MTX", contract, "100000", price0 - 3, 6),
        row(cur, "MTX", contract, end, price0 + 1, 8),
    ]


class Env:
    def __init__(self, files):
        self.files = files  # date -> csv bytes
        self.fetched = []

    def fetch(self, url):
        self.fetched.append(url)
        if url == fetch_taifex.PAGE_URL:
            return page(sorted(self.files))
        for d, data in self.files.items():
            if url == BASE + f"Daily_{d.replace('-', '_')}.zip":
                return zip_bytes(f"Daily_{d.replace('-', '_')}.csv", data)
        raise AssertionError(url)


class FetchTaifexTest(unittest.TestCase):
    def setUp(self):
        self._tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self._tmp.cleanup)
        self.dir = self._tmp.name
        self.ids = iter(f"{i:012x}" for i in range(1, 100))

    def run_main(self, env, today, extra=()):
        return fetch_taifex.main(
            ["--data-dir", self.dir, *extra],
            fetch=env.fetch,
            today=today,
            new_id=lambda: next(self.ids),
        )

    def index(self):
        with open(os.path.join(self.dir, "index.json")) as f:
            return json.load(f)

    def day_file(self, i):
        with open(os.path.join(self.dir, "days", i + ".json")) as f:
            return json.load(f)

    def snapshot(self):
        out = {}
        for root, _, names in os.walk(self.dir):
            for n in names:
                p = os.path.join(root, n)
                with open(p, "rb") as f:
                    out[os.path.relpath(p, self.dir)] = f.read()
        return out

    def test_lists_csv_links(self):
        html = (
            '<a href="/file/taifex/Dailydownload/DailydownloadCSV/Daily_2026_11_30.zip">a</a>'
            '<a href="/file/taifex/Dailydownload/Daily_2026_11_30.zip">rpt</a>'
            '<a href="/file/taifex/Dailydownload/DailydownloadCSV/Daily_2026_11_27.zip">b</a>'
            '<a href="/file/taifex/Dailydownload/DailydownloadCSV/Daily_2026_11_27.zip">dup</a>'
        )
        self.assertEqual(
            fetch_taifex.list_links(html),
            [
                ("2026-11-27", BASE + "Daily_2026_11_27.zip"),
                ("2026-11-30", BASE + "Daily_2026_11_30.zip"),
            ],
        )

    def test_parses_big5_product_rows(self):
        data = csv_bytes([
            row("20261126", "MTX", "202612", "230000", 39500, 2),
            row("20261127", "TX", "202612", "084500", 39600, 9),
            row("20261127", "MTX", "202612", "084500", 39586.5, 342),
            row("20261127", "TMF", "202612", "084501", 39587, 1),
            row("20261127", "MTX", "202612W1", "084502", 39590, 4),
        ])
        got = fetch_taifex.parse_csv(data, "2026-11-27", "MTX", "f.csv")
        self.assertEqual(
            got,
            {
                "202612": [[-3600000, 39500, 2], [31500000, 39586.5, 342]],
                "202612W1": [[31502000, 39590, 4]],
            },
        )
        self.assertIsInstance(got["202612"][0][1], int)
        bad = csv_bytes([row("20261127", "MTX", "202612", "084500", "abc", 2)])
        with self.assertRaisesRegex(fetch_taifex.ParseError, r"f\.csv:2:"):
            fetch_taifex.parse_csv(bad, "2026-11-27", "MTX", "f.csv")

    def test_picks_busiest_monthly_contract(self):
        def t(sec):
            return [31500000 + sec * 1000, 100, 1]

        day = [t(i) for i in range(3)]
        night = [[-1000, 100, 1]] * 10
        by = {
            "202612": day,
            "202701": [t(0)],
            "202612W1": [t(i) for i in range(20)],
            "202612/202701": [t(i) for i in range(30)],
        }
        self.assertEqual(fetch_taifex.pick_contract(by), "202612")
        # no day-session tick anywhere: most ticks overall
        self.assertEqual(
            fetch_taifex.pick_contract({"202612": night[:2], "202701": night}), "202701"
        )
        self.assertIsNone(fetch_taifex.pick_contract({"202612W1": day}))

    def test_day_file_hides_date(self):
        env = Env({"2026-11-27": csv_bytes(day_rows("2026-11-27"))})
        self.assertEqual(self.run_main(env, date(2026, 11, 30)), 0)
        entry = self.index()[0]
        self.assertEqual(entry["date"], "2026-11-27")
        names = os.listdir(os.path.join(self.dir, "days"))
        self.assertEqual(names, [entry["id"] + ".json"])
        text = open(os.path.join(self.dir, "days", names[0])).read()
        for s in ("2026-11-27", "20261127", "2026/11/27"):
            self.assertNotIn(s, names[0] + text)
        d = self.day_file(entry["id"])
        self.assertEqual(set(d), {"id", "symbol", "contract", "ticks"})
        self.assertEqual(d["symbol"], "MTX")
        self.assertTrue(all(abs(tk[0]) < 10**12 for tk in d["ticks"]))
        self.assertRegex(entry["id"], r"^[0-9a-f]{12}$")

    def test_index_uses_day_session(self):
        env = Env({"2026-11-27": csv_bytes(day_rows("2026-11-27", end="134459"))})
        self.run_main(env, date(2026, 11, 30))
        e = self.index()[0]
        self.assertEqual(
            {k: e[k] for k in ("open", "high", "low", "close", "rangePts", "volume")},
            {"open": 100, "high": 105, "low": 97, "close": 101, "rangePts": 8, "volume": 20},
        )
        self.assertEqual(len(self.day_file(e["id"])["ticks"]), 5)
        self.assertEqual(e["flags"], [])

    def test_flags_abnormal_days(self):
        night_only = [row("20261126", "MTX", "202612", "150000", 90, 1)]
        env = Env({
            "2026-11-27": csv_bytes(night_only),
            "2026-11-30": csv_bytes(day_rows("2026-11-30", end="133000")),
        })
        self.run_main(env, date(2026, 12, 1))
        idx = self.index()
        self.assertEqual(idx[0]["flags"], ["no-day-session"])
        self.assertIsNone(idx[0]["open"])
        self.assertIsNone(idx[0]["volume"])
        self.assertEqual(idx[1]["flags"], ["short-session"])

        # contract change vs previous indexed day, recomputed over whole index
        self.tearDown_dir()
        env = Env({
            "2026-11-27": csv_bytes(day_rows("2026-11-27")),
            "2026-11-30": csv_bytes(day_rows("2026-11-30", contract="202701")),
        })
        self.run_main(env, date(2026, 12, 1))
        idx = self.index()
        self.assertEqual(idx[0]["flags"], [])
        self.assertEqual(idx[1]["flags"], ["contract-change"])

    def tearDown_dir(self):
        import shutil

        shutil.rmtree(self.dir)
        os.makedirs(self.dir)

    def test_skips_indexed_dates(self):
        env = Env({
            "2026-11-27": csv_bytes(day_rows("2026-11-27")),
            "2026-11-30": csv_bytes(day_rows("2026-11-30")),
        })
        # first run: only 11-27 is before today
        self.run_main(env, date(2026, 11, 30))
        env.fetched.clear()
        self.run_main(env, date(2026, 12, 1))
        self.assertEqual(
            env.fetched,
            [fetch_taifex.PAGE_URL, BASE + "Daily_2026_11_30.zip"],
        )
        self.assertEqual([e["date"] for e in self.index()], ["2026-11-27", "2026-11-30"])

    def test_skips_today(self):
        env = Env({
            "2026-11-27": csv_bytes(day_rows("2026-11-27")),
            "2026-11-30": csv_bytes(day_rows("2026-11-30")),
        })
        # the date is what matters, not the clock time
        for _ in range(2):
            self.tearDown_dir()
            env.fetched.clear()
            self.run_main(env, date(2026, 11, 30))
            self.assertEqual(env.fetched, [fetch_taifex.PAGE_URL, BASE + "Daily_2026_11_27.zip"])
            self.assertEqual([e["date"] for e in self.index()], ["2026-11-27"])

    def test_malformed_file_changes_nothing(self):
        good = Env({"2026-11-27": csv_bytes(day_rows("2026-11-27"))})
        self.run_main(good, date(2026, 11, 30))
        before = self.snapshot()
        bad_rows = day_rows("2026-11-30")
        bad_rows[2] = row("20261130", "MTX", "202612", "090000", "x1", 4)
        env = Env({
            "2026-11-27": good.files["2026-11-27"],
            "2026-11-30": csv_bytes(bad_rows),
        })
        err = io.StringIO()
        old, sys.stderr = sys.stderr, err
        try:
            rc = self.run_main(env, date(2026, 12, 1))
        finally:
            sys.stderr = old
        self.assertNotEqual(rc, 0)
        self.assertIn("Daily_2026_11_30.csv:4:", err.getvalue())
        self.assertEqual(self.snapshot(), before)


if __name__ == "__main__":
    unittest.main()
