import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { buildBars, hhmmToMs, pickDay, sessionTicks } from "../../src/feed";
import { MTX } from "../../src/instruments";
import type { DayFile, IndexEntry } from "../../src/types";

const dir = new URL("./data/", import.meta.url);
const index: IndexEntry[] = JSON.parse(readFileSync(new URL("index.json", dir), "utf8"));
const days: DayFile[] = index.map((e) => JSON.parse(readFileSync(new URL(`days/${e.id}.json`, dir), "utf8")));

// e2e 依賴這些路徑特性（tasks.md 1.4）；改 fixture 時這裡會先壞。
describe("e2e fixtures", () => {
  it("three pickable days with the same price path", () => {
    expect(days).toHaveLength(3);
    expect(index.every((e) => /^\d{4}-\d{2}-\d{2}$/.test(e.date))).toBe(true);
    expect(new Set(days.map((d) => JSON.stringify(d.ticks))).size).toBe(1);
    expect(pickDay(index, 1)).not.toBeNull();
  });

  it("price path covers opening minutes, a gap, stop and target moves, and the flat tick", () => {
    const t = sessionTicks(days[0], MTX);
    expect(t[0].t).toBe(hhmmToMs("08:45"));
    const opening = buildBars(t.filter((k) => k.t < hhmmToMs("08:58")), 1, hhmmToMs("08:45"));
    expect(opening).toHaveLength(13);
    const gaps = t.slice(1).map((k, i) => k.t - t[i].t);
    expect(Math.max(...gaps)).toBeGreaterThanOrEqual(10 * 60000);
    const ps = t.map((k) => k.p);
    expect(Math.max(...ps) - ps[0]).toBeGreaterThanOrEqual(60);
    expect(Math.max(...ps) - Math.min(...ps)).toBeGreaterThanOrEqual(150);
    expect(t.at(-1)!.t).toBeGreaterThanOrEqual(hhmmToMs(MTX.flatTime));
    expect(ps.every(Number.isInteger)).toBe(true);
  });
});
