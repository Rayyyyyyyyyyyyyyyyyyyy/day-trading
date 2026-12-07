import { pickDay } from "../../feed";
import type { Challenge, IndexEntry } from "../../types";

// FNV-1a
const hash = (s: string) => [...s].reduce((h, ch) => Math.imul(h ^ ch.charCodeAt(0), 16777619), 2166136261) >>> 0;

// 已用過 = 考核已收盤的日子加上目前這天；抽不到時回 null。
export function pickUnusedDay(index: IndexEntry[], challenge: Challenge, current: { dayId: string } | null): string | null {
  const used = new Set([...challenge.days.map((d) => d.dayId), current?.dayId]);
  return pickDay(index.filter((e) => !used.has(e.id)), hash(challenge.id) + challenge.days.length + 1);
}
