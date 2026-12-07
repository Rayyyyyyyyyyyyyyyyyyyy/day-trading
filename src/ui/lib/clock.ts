import type { Instrument } from "../../types";

const pad = (n: number) => String(n).padStart(2, "0");

export function hms(ms: number): string {
  const s = Math.floor(ms / 1000);
  return `${pad(Math.floor(s / 3600))}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`;
}

const parts = (utcMs: number, timeZone: string) =>
  Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" })
      .formatToParts(utcMs)
      .map((p) => [p.type, Number(p.value)]),
  );

const offset = (utcMs: number, timeZone: string) => {
  const p = parts(utcMs, timeZone);
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - utcMs;
};

// t 是交易所當地 00:00 起算的毫秒；date 只用來算日光節約，不顯示。
export function clocks(t: number, instrument: Instrument, date: string): { exchange: string; taiwan: string | null } {
  const exchange = hms(t);
  if (instrument.timeZone === "Asia/Taipei") return { exchange, taiwan: null };
  const wall = Date.parse(`${date}T00:00:00Z`) + t;
  // shortcut: 日光節約切換那一小時內會差一小時，盤中不會碰到；要支援夜盤再改成二次修正。
  const utc = wall - offset(wall, instrument.timeZone);
  const tw = parts(utc, "Asia/Taipei");
  return { exchange, taiwan: `${pad(tw.hour)}:${pad(tw.minute)}:${pad(tw.second)}` };
}
