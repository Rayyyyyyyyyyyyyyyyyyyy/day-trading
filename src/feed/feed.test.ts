import { it, expect } from "vitest";
import { MTX } from "../instruments";
import type { Bar, DayFile, IndexEntry, Tick } from "../types";
import { buildBars, hhmmToMs, mulberry32, pickDay, sessionTicks } from "./index";

const entry = (id: string, flags: string[] = []): IndexEntry => ({ id, date: id, contract: "X", open: null, high: null, low: null, close: null, rangePts: null, volume: null, flags });
const ms = (h: number, m: number, s = 0) => ((h * 60 + m) * 60 + s) * 1000;

it("pickDay is deterministic per seed", () => {
  const index = Array.from({ length: 10 }, (_, i) => entry(`d${i}`));
  expect(pickDay(index, 42)).toBe(pickDay(index, 42));
  const first = pickDay(index, 42);
  const other = Array.from({ length: 100 }, (_, s) => s).find((s) => pickDay(index, s) !== first);
  expect(other).toBeDefined();
});

it("pickDay skips flagged days", () => {
  const index = [entry("a", ["short-session"]), entry("b", ["short-session"]), entry("ok"), entry("c", ["short-session"]), entry("d", ["short-session"])];
  for (let s = 0; s < 100; s++) expect(pickDay(index, s)).toBe("ok");
  expect(pickDay(index.filter((e) => e.id !== "ok"), 1)).toBeNull();
});

it("sessionTicks keeps the session window", () => {
  const day: DayFile = { id: "d", symbol: "MTX", contract: "X", ticks: [
    [-9 * 3600000, 100, 1], [ms(8, 44, 59), 101, 1], [ms(8, 45), 102, 1], [ms(13, 39, 59), 103, 1], [ms(13, 40, 30), 104, 1], [ms(13, 44), 105, 1],
  ] };
  expect(sessionTicks(day, MTX)).toEqual([{ t: ms(8, 45), p: 102, v: 1 }, { t: ms(13, 39, 59), p: 103, v: 1 }, { t: ms(13, 40, 30), p: 104, v: 1 }]);
});

it("buildBars aggregates one-minute bars", () => {
  const start = hhmmToMs("08:45");
  const ticks: Tick[] = [[ms(8, 45, 5), 100], [ms(8, 45, 40), 103], [ms(8, 45, 59), 99], [ms(8, 46, 10), 101]].map(([t, p]) => ({ t, p, v: 2 }));
  expect(buildBars(ticks, 1, start)).toEqual([
    { t: ms(8, 45), o: 100, h: 103, l: 99, c: 99, v: 6 },
    { t: ms(8, 46), o: 101, h: 101, l: 101, c: 101, v: 2 },
  ]);
});

it("five-minute bars merge one-minute bars", () => {
  const start = hhmmToMs("08:45");
  const rnd = mulberry32(7);
  const ticks: Tick[] = [];
  let p = 1000;
  for (let i = 0; i < 400; i++) { p += Math.floor(rnd() * 5) - 2; ticks.push({ t: start + Math.floor((i * 30 * 60000) / 400), p, v: 1 + Math.floor(rnd() * 3) }); }
  const one = buildBars(ticks, 1, start);
  const merged: Bar[] = [];
  for (const b of one) {
    const t = start + Math.floor((b.t - start) / 300000) * 300000;
    const last = merged[merged.length - 1];
    if (last && last.t === t) { last.h = Math.max(last.h, b.h); last.l = Math.min(last.l, b.l); last.c = b.c; last.v += b.v; }
    else merged.push({ ...b, t });
  }
  expect(buildBars(ticks, 5, start)).toEqual(merged);
});
