import type { Session } from "../../day";
import { sessionTicks } from "../../feed";
import type { DayFile } from "../../types";

export const STORAGE_KEY = "day-trading:v1";

type Persistable = { session: Session | null };

// 不存 ticks：一天最多約 46 萬筆，超過 localStorage 容量。
export function serialize(state: Persistable): string {
  if (!state.session) return JSON.stringify(state);
  const { ticks: _, ...session } = state.session;
  return JSON.stringify({ ...state, session });
}

export function restore<T extends Persistable>(saved: string, dayFile: DayFile | null): T {
  const state = JSON.parse(saved);
  if (!state.session) return state;
  if (!dayFile || dayFile.id !== state.session.dayId) throw new Error(`day file ${dayFile?.id} does not match saved day ${state.session.dayId}`);
  // session.instrument 已含考核的 flatTime，與 createDay 切出的 ticks 相同。
  return { ...state, session: { ...state.session, ticks: sessionTicks(dayFile, state.session.instrument) } };
}
