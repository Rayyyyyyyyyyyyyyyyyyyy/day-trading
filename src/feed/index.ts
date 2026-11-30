import type { Bar, DayFile, IndexEntry, Instrument, Tick } from "../types";

export const hhmmToMs = (hhmm: string): number => {
  const [h, m] = hhmm.split(":").map(Number);
  return (h * 60 + m) * 60000;
};

export function mulberry32(seed: number): () => number {
  return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export const DEFAULT_EXCLUDE = ["no-day-session", "short-session", "contract-change"];

export function pickDay(index: IndexEntry[], seed: number, exclude: string[] = DEFAULT_EXCLUDE): string | null {
  const ok = index.filter((e) => !e.flags.some((f) => exclude.includes(f)));
  return ok.length === 0 ? null : ok[Math.floor(mulberry32(seed)() * ok.length)].id;
}

export function sessionTicks(day: DayFile, instrument: Instrument): Tick[] {
  const start = hhmmToMs(instrument.sessionStart);
  const flat = hhmmToMs(instrument.flatTime);
  const all = day.ticks.map(([t, p, v]) => ({ t, p, v })).sort((a, b) => a.t - b.t); // Array.sort is stable
  const out = all.filter((k) => k.t >= start && k.t < flat);
  const flatTick = all.find((k) => k.t >= flat);
  return flatTick ? [...out, flatTick] : out;
}

export function buildBars(ticks: Tick[], minutes: number, sessionStartMs: number): Bar[] {
  const size = minutes * 60000;
  const bars = new Map<number, Bar>();
  for (const { t, p, v } of ticks) {
    const bt = sessionStartMs + Math.floor((t - sessionStartMs) / size) * size;
    const b = bars.get(bt);
    if (!b) bars.set(bt, { t: bt, o: p, h: p, l: p, c: p, v });
    else { b.h = Math.max(b.h, p); b.l = Math.min(b.l, p); b.c = p; b.v += v; }
  }
  return [...bars.values()].sort((a, b) => a.t - b.t);
}
