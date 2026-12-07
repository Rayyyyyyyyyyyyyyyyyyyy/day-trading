import { create } from "zustand";
import { act, createDay, type Action, type Session } from "../day";
import { newChallenge } from "../rules";
import type { Challenge, DayFile, IndexEntry, Instrument, PersonalRules, RuleSet } from "../types";
import { fetchDay, fetchIndex } from "./data";
import { pickUnusedDay } from "./lib/days";
import { preview } from "./lib/orderPreview";
import { STORAGE_KEY, restore, serialize } from "./lib/persist";
import { advance, nextBar } from "./lib/playback";
import { reasonText } from "./lib/reasons";
import { canStartNextDay } from "./lib/review";

export const SPEEDS = [0.25, 0.5, 1, 2, 4, 8] as const;
export type Speed = (typeof SPEEDS)[number];
export type Tab = "trading" | "review" | "stats" | "challenge";
export type Settings = { redUp: boolean };
export type OrderForm = { stopPts: number | null; targetMode: "none" | "r" | "pts"; targetValue: number | null; qtyOverride: number | null };

// 一個 phase 取代 loading／error／playing 等各自同步的布林。
export type Phase =
  | { kind: "no-challenge" }
  | { kind: "no-data"; reason: "missing" | "used-up" }
  | { kind: "loading" }
  | { kind: "error"; message: string; retry: () => Promise<void> }
  | { kind: "paused" }
  | { kind: "playing" }
  | { kind: "closed" };

type Saved = { settings: Settings; challenge: Challenge | null; session: Session | null; simMs: number; tab: Tab };

export type State = OrderForm & {
  phase: Phase;
  settings: Settings;
  index: IndexEntry[];
  // 有 session 時恆等於 session.challenge（commit／setTag 一起寫）。
  challenge: Challenge | null;
  session: Session | null;
  simMs: number;
  speed: Speed;
  tab: Tab;
  timeframe: 1 | 5;
  // 每次被拒都是新物件，同一代碼連續被拒也能觸發焦點移動。
  lastRejection: { code: string } | null;
  init: () => Promise<void>;
  retry: () => Promise<void>;
  startChallenge: (ruleSet: RuleSet, personal: PersonalRules, instrument: Instrument) => Promise<void>;
  newChallenge: () => void;
  startDay: () => Promise<void>;
  play: () => void;
  pause: () => void;
  setSpeed: (speed: Speed) => void;
  setTimeframe: (minutes: 1 | 5) => void;
  setTab: (tab: Tab) => void;
  setSettings: (patch: Partial<Settings>) => void;
  setForm: (patch: Partial<OrderForm>) => void;
  nextBar: () => void;
  place: (side: 1 | -1) => void;
  flatten: () => void;
  moveStopToEntry: () => void;
  setTag: (tradeId: string, patch: Record<string, unknown>) => void;
  closeAndReview: () => void;
};

const EMPTY_FORM: OrderForm = { stopPts: null, targetMode: "none", targetValue: null, qtyOverride: null };

export const makeStore = () =>
  create<State>()((set, get, api) => {
    // 收盤（done 由 false 變 true）時停播；失敗留在交易頁，其他（含最後一天通過）切到檢討，讓當天交易也能貼標籤。
    const commit = (session: Session, extra: Partial<State> = {}) =>
      set((st) => {
        const closing = session.done && !st.session?.done;
        return {
          ...extra,
          session,
          challenge: session.challenge,
          ...(closing && { phase: { kind: "closed" as const }, ...(session.challenge.status !== "failed" && { tab: "review" as const }) }),
        };
      });

    const fail = (message: string, retry: () => Promise<void>) => set({ phase: { kind: "error", message, retry } });

    const loadDay = async (dayId: string, build: (file: DayFile) => { session: Session; simMs: number } | { rejected: string }): Promise<void> => {
      set({ phase: { kind: "loading" } });
      const again = () => loadDay(dayId, build);
      const r = await fetchDay(dayId);
      if (r.kind !== "ok") return fail(r.kind === "error" ? r.message : dayId, again);
      const b = build(r.value);
      if ("rejected" in b) return fail(reasonText(b.rejected), again);
      set({ session: b.session, challenge: b.session.challenge, simMs: b.simMs, phase: { kind: b.session.done ? "closed" : "paused" } });
    };

    const run = (action: Action) => {
      const { session } = get();
      if (!session) return;
      const r = act(session, action);
      if (r.rejected) set({ lastRejection: { code: r.rejected } });
      else commit(r.session, { lastRejection: null });
    };

    const advanceTo = (toMs: number) => {
      const { session } = get();
      if (!session) return;
      const s = advance(session, toMs).session;
      commit(s, { simMs: s.done ? s.last!.t : toMs });
    };

    let loop = 0;
    let saving = false;

    const boot = async (): Promise<void> => {
      const raw = localStorage.getItem(STORAGE_KEY);
      let saved: Saved | null = null;
      try {
        saved = raw ? JSON.parse(raw) : null;
      } catch {
        saved = null;
      }
      if (saved) set({ settings: saved.settings, challenge: saved.challenge, simMs: saved.simMs, tab: saved.tab });
      const idx = await fetchIndex();
      if (idx.kind === "error") return fail(idx.message, boot);
      set({ index: idx.kind === "ok" ? idx.value : [] });
      if (saved?.session) return loadDay(saved.session.dayId, (file) => ({ session: restore<Saved>(raw!, file).session!, simMs: saved.simMs }));
      if (get().challenge?.status === "active") return get().startDay();
      set(idx.kind === "ok" ? { phase: { kind: "no-challenge" }, tab: "challenge" } : { phase: { kind: "no-data", reason: "missing" }, tab: "trading" });
    };

    return {
      ...EMPTY_FORM,
      phase: { kind: "loading" },
      settings: { redUp: true },
      index: [],
      challenge: null,
      session: null,
      simMs: 0,
      speed: 1,
      tab: "trading",
      timeframe: 1,
      lastRejection: null,

      init: async () => {
        if (saving) return;
        saving = true;
        // 載入中或失敗時 session 還沒接回，此時存檔會蓋掉上次的進度。
        api.subscribe((st) => {
          if (st.phase.kind === "loading" || st.phase.kind === "error") return;
          const { settings, challenge, session, simMs, tab } = st;
          const saved: Saved = { settings, challenge, session, simMs, tab };
          localStorage.setItem(STORAGE_KEY, serialize(saved));
        });
        return boot();
      },

      retry: async () => {
        const { phase } = get();
        if (phase.kind === "error") return phase.retry();
      },

      startChallenge: (ruleSet, personal, instrument) => {
        set({ ...EMPTY_FORM, challenge: newChallenge(crypto.randomUUID(), ruleSet, personal, instrument), session: null, lastRejection: null });
        return get().startDay();
      },

      // 開新考核：只在沒有進行中的考核時清掉，不能拿來重練。
      newChallenge: () => {
        if (get().challenge?.status === "active") return;
        set({ ...EMPTY_FORM, challenge: null, session: null, lastRejection: null, tab: "challenge", phase: get().index.length ? { kind: "no-challenge" } : { kind: "no-data", reason: "missing" } });
      },

      startDay: async () => {
        const { challenge, session, phase } = get();
        if (phase.kind === "loading" || challenge?.status !== "active") return;
        if (session && (!session.done || !canStartNextDay(challenge, session.dayNo))) return;
        set({ phase: { kind: "loading" }, tab: "trading", lastRejection: null });
        const idx = await fetchIndex();
        if (idx.kind === "error") return fail(idx.message, get().startDay);
        const index = idx.kind === "ok" ? idx.value : [];
        const dayId = pickUnusedDay(index, challenge, session);
        if (!dayId) return set({ index, phase: { kind: "no-data", reason: index.length ? "used-up" : "missing" } });
        set({ index });
        return loadDay(dayId, (file) => {
          const s = createDay(challenge, file, challenge.instrument);
          return "rejected" in s ? s : { session: s, simMs: s.ticks[0].t };
        });
      },

      play: () => {
        if (get().phase.kind !== "paused") return;
        set({ phase: { kind: "playing" } });
        const id = ++loop;
        let prev: number | null = null;
        const frame = (now: number) => {
          if (id !== loop || get().phase.kind !== "playing") return;
          if (prev !== null) advanceTo(get().simMs + (now - prev) * get().speed);
          prev = now;
          if (get().phase.kind === "playing") requestAnimationFrame(frame);
        };
        requestAnimationFrame(frame);
      },

      pause: () => {
        if (get().phase.kind === "playing") set({ phase: { kind: "paused" } });
      },

      setSpeed: (speed) => set({ speed }),
      setTimeframe: (timeframe) => set({ timeframe }),
      setTab: (tab) => set({ tab }),
      setSettings: (patch) => set((st) => ({ settings: { ...st.settings, ...patch } })),
      setForm: (patch) => set({ ...patch, lastRejection: null }), // 改了表單，上一次的拒絕原因就不再適用

      nextBar: () => {
        const { session, timeframe } = get();
        if (!session || session.done) return;
        const r = nextBar(session, timeframe);
        commit(r.session, { simMs: r.simMs });
      },

      place: (side) => {
        const { session, stopPts, qtyOverride, targetMode, targetValue } = get();
        if (!session) return;
        const qty = qtyOverride ?? (stopPts ? preview(session, { stopPts }).qty : 0);
        const target = targetMode === "none" || targetValue === null ? undefined : targetMode === "r" ? { r: targetValue } : { pts: targetValue };
        run({ type: "place", order: { side, qty, ...(stopPts !== null && { stop: { pts: stopPts } }), ...(target && { target }) } });
      },

      flatten: () => run({ type: "flatten" }),
      moveStopToEntry: () => run({ type: "moveStopToEntry" }),

      setTag: (tradeId, patch) => {
        const { challenge, session } = get();
        if (!challenge) return;
        const c = { ...challenge, trades: challenge.trades.map((t) => (t.id === tradeId ? { ...t, tags: { ...t.tags, ...patch } } : t)) };
        set({ challenge: c, session: session && { ...session, challenge: c } });
      },

      // 收盤並檢討：把剩下的 tick 全部走完，部位照行情出場。
      closeAndReview: () => {
        const { session } = get();
        if (session && !session.done) advanceTo(Infinity);
      },
    };
  });

export const useStore = makeStore();

if (import.meta.env.DEV && typeof window !== "undefined") (window as unknown as { __store: typeof useStore }).__store = useStore;
