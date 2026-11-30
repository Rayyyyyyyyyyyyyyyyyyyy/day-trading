#!/usr/bin/env python3
"""Download TAIFEX daily tick CSVs (last 30 trading days) into data/. Stdlib only."""
import argparse
import io
import json
import math
import os
import re
import secrets
import sys
import urllib.request
import zipfile
from datetime import date, datetime
from zoneinfo import ZoneInfo

PAGE_URL = "https://www.taifex.com.tw/cht/3/dlFutPrevious30DaysSalesData"
FILE_BASE = "https://www.taifex.com.tw/file/taifex/"
LINK_RE = re.compile(r"Dailydownload/DailydownloadCSV/Daily_(\d{4})_(\d{2})_(\d{2})\.zip")
HEADER = ["成交日期", "商品代號", "到期月份(週別)", "成交時間", "成交價格",
          "成交數量(B+S)", "近月價格", "遠月價格", "開盤集合競價"]
DAY_START, DAY_END, SHORT_END = 31_500_000, 49_500_000, 49_200_000  # 08:45, 13:45, 13:40


class ParseError(Exception):
    pass


def list_links(html):
    found = {}
    for m in LINK_RE.finditer(html):
        found[f"{m[1]}-{m[2]}-{m[3]}"] = FILE_BASE + m[0]
    return sorted(found.items())


def parse_csv(data, trading_date, product, name):
    base = datetime.strptime(trading_date, "%Y-%m-%d")
    out = {}
    for n, raw in enumerate(data.split(b"\n"), 1):
        try:
            line = raw.decode("big5").strip("\r")
        except UnicodeDecodeError as e:
            raise ParseError(f"{name}:{n}: Big5 decode failed ({e.reason})")
        if n == 1:
            if [c.strip() for c in line.split(",")] != HEADER:
                raise ParseError(f"{name}:1: unexpected header")
            continue
        if not line.strip():
            continue
        f = [c.strip() for c in line.split(",")]
        if len(f) >= 2 and f[1] != product:
            continue
        if len(f) < 6:
            raise ParseError(f"{name}:{n}: expected at least 6 fields, got {len(f)}")
        try:
            dt = datetime.strptime(f[0] + f[3], "%Y%m%d%H%M%S")
        except ValueError:
            raise ParseError(f"{name}:{n}: bad date/time {f[0]!r} {f[3]!r}")
        try:
            p = float(f[4])
            if not math.isfinite(p):
                raise ValueError
            v = int(f[5])
        except ValueError:
            raise ParseError(f"{name}:{n}: price/volume not numeric {f[4]!r} {f[5]!r}")
        d = dt - base
        t = d.days * 86_400_000 + d.seconds * 1000
        out.setdefault(f[2], []).append([t, int(p) if p.is_integer() else p, v])
    return out


def in_day(t):
    return DAY_START <= t <= DAY_END


def pick_contract(by_contract):
    monthly = {k: v for k, v in by_contract.items() if re.fullmatch(r"\d{6}", k)}
    if not monthly:
        return None
    day = {k: sum(in_day(t[0]) for t in v) for k, v in monthly.items()}
    score = day if any(day.values()) else {k: len(v) for k, v in monthly.items()}
    return min(score, key=lambda k: (-score[k], k))


def summarise(ticks):
    d = [t for t in ticks if in_day(t[0])]
    if not d:
        return dict.fromkeys(("open", "high", "low", "close", "rangePts", "volume"))
    hi, lo = max(t[1] for t in d), min(t[1] for t in d)
    return {"open": d[0][1], "high": hi, "low": lo, "close": d[-1][1],
            "rangePts": hi - lo, "volume": sum(t[2] for t in d)}


def write_json(path, obj):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    tmp = path + ".tmp"
    with open(tmp, "w") as f:
        json.dump(obj, f, separators=(",", ":"))
    os.replace(tmp, path)


def http_get(url):
    req = urllib.request.Request(url, headers={"User-Agent": "day-trading-fetch"})
    with urllib.request.urlopen(req, timeout=60) as r:
        return r.read()


def read_csv_from_zip(blob, url):
    with zipfile.ZipFile(io.BytesIO(blob)) as z:
        names = [n for n in z.namelist() if n.lower().endswith(".csv")]
        if len(names) != 1:
            raise ParseError(f"{url}: expected exactly one .csv in zip, got {len(names)}")
        return names[0], z.read(names[0])


def compute_flags(index, days_dir):
    prev = None
    for e in sorted(index, key=lambda e: e["date"]):
        with open(os.path.join(days_dir, e["id"] + ".json")) as f:
            day = [t[0] for t in json.load(f)["ticks"] if in_day(t[0])]
        flags = []
        if not day:
            flags.append("no-day-session")
        elif day[-1] < SHORT_END:
            flags.append("short-session")
        if prev is not None and prev != e["contract"]:
            flags.append("contract-change")
        e["flags"] = flags
        prev = e["contract"]


def main(argv=None, fetch=None, today=None, new_id=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("--product", default="MTX")
    ap.add_argument("--data-dir", default="data")
    a = ap.parse_args(argv)
    fetch = fetch or http_get
    new_id = new_id or (lambda: secrets.token_hex(6))
    today = today or datetime.now(ZoneInfo("Asia/Taipei")).date()
    index_path = os.path.join(a.data_dir, "index.json")
    days_dir = os.path.join(a.data_dir, "days")
    index = []
    if os.path.exists(index_path):
        with open(index_path) as f:
            index = json.load(f)
    have = {e["date"] for e in index}

    # download and parse everything first; write only if all of it succeeded
    new = []
    try:
        links = list_links(fetch(PAGE_URL).decode("utf-8", "replace"))
        for d, url in links:
            if d in have or date.fromisoformat(d) >= today:
                continue
            name, data = read_csv_from_zip(fetch(url), url)
            by = parse_csv(data, d, a.product, name)
            contract = pick_contract(by)
            if contract is None:
                print(f"{d}: no monthly {a.product} contract, skipped", file=sys.stderr)
                continue
            new.append((d, contract, by[contract]))
    except (ParseError, OSError, zipfile.BadZipFile) as e:
        print(f"error: {e}", file=sys.stderr)
        return 1

    for d, contract, ticks in new:
        i = new_id()
        write_json(os.path.join(days_dir, i + ".json"),
                   {"id": i, "symbol": a.product, "contract": contract, "ticks": ticks})
        index.append({"id": i, "date": d, "contract": contract, **summarise(ticks), "flags": []})
        print(f"{d} {contract} {len(ticks)} ticks")
    index.sort(key=lambda e: e["date"])
    if new or index:
        compute_flags(index, days_dir)
        write_json(index_path, index)
    print(f"{len(index)} days in index")
    return 0


if __name__ == "__main__":
    sys.exit(main())
