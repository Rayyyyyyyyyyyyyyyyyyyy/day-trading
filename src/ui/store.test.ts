import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { hhmmToMs } from "../feed";
import { MTX } from "../instruments";
import { MTX_50K_PRACTICE } from "../rules/presets";
import { STORAGE_KEY } from "./lib/persist";
import { makeStore } from "./store";

const FIXTURES = new URL("../../e2e/fixtures/data/", import.meta.url);
const personal = { riskPerTrade: 10000, dailyLossLimit: 20000, maxTradesPerDay: 5 };
const at = (hhmmss: string) => hhmmToMs(hhmmss.slice(0, 5)) + Number(hhmmss.slice(6) || 0) * 1000;

const storage = new Map<string, string>();
const failOnce = new Set<string>();
let indexMissing = false;
let frames: FrameRequestCallback[] = [];
let now = 0;
const runFrame = (ms: number) => {
  now += ms;
  const due = frames;
  frames = [];
  due.forEach((f) => f(now));
};
// 播放到指定的模擬時間（速度 1）。
const playUntil = (store: ReturnType<typeof makeStore>, t: number) => {
  store.getState().play();
  runFrame(0);
  runFrame(t - store.getState().simMs);
};

beforeEach(() => {
  storage.clear();
  failOnce.clear();
  indexMissing = false;
  frames = [];
  now = 0;
  vi.stubGlobal("localStorage", { getItem: (k: string) => storage.get(k) ?? null, setItem: (k: string, v: string) => void storage.set(k, v), removeItem: (k: string) => void storage.delete(k) });
  vi.stubGlobal("requestAnimationFrame", (f: FrameRequestCallback) => frames.push(f));
  vi.stubGlobal("fetch", async (url: string) => {
    const path = url.replace(/^\/data\//, "");
    if (failOnce.delete(path)) return new Response("boom", { status: 500 });
    if (indexMissing && path === "index.json") return new Response("not found", { status: 404 });
    return new Response(readFileSync(new URL(path, FIXTURES)));
  });
});
afterEach(() => vi.unstubAllGlobals());

async function started(ruleSet = MTX_50K_PRACTICE) {
  const store = makeStore();
  await store.getState().init();
  await store.getState().startChallenge(ruleSet, personal, MTX);
  return store;
}

describe("store", () => {
  it("starts a challenge and runs the order flow", async () => {
    const store = makeStore();
    await store.getState().init();
    expect(store.getState()).toMatchObject({ phase: { kind: "no-challenge" }, tab: "challenge", challenge: null });

    await store.getState().startChallenge(MTX_50K_PRACTICE, personal, MTX);
    const s = store.getState();
    expect(s.challenge).toMatchObject({ status: "active", ruleSet: MTX_50K_PRACTICE, personal });
    expect(s.challenge!.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(s).toMatchObject({ phase: { kind: "paused" }, tab: "trading", simMs: at("08:45:00") });

    s.place(1);
    expect(store.getState().lastRejection).toEqual({ code: "no-tick" });

    playUntil(store, at("08:45:03"));
    store.getState().pause();
    expect(store.getState().session!.last!.t).toBe(at("08:45:00"));

    store.getState().place(1);
    expect(store.getState().lastRejection).toEqual({ code: "stop-required" });
    expect(store.getState().session!.broker.position).toBeNull();

    store.getState().setForm({ stopPts: 30 });
    store.getState().place(1);
    // 建議口數 = floor(10000 / (30×50 + 2 跳滑價×50 + 2×50 手續費)) = 5；進場價 20000 + 1 跳滑價。
    expect(store.getState().session!.broker.position).toMatchObject({ side: 1, qty: 5, entry: 20001, stop: 19971 });
    expect(store.getState().lastRejection).toBeNull();

    store.getState().place(1);
    expect(store.getState().lastRejection).toEqual({ code: "position-open" });

    store.getState().flatten();
    const after = store.getState();
    expect(after.session!.broker.position).toBeNull();
    expect(after.challenge!.trades).toMatchObject([{ exitReason: "manual", pnl: -1000 }]);
    expect(after.challenge!.balance).toBe(MTX_50K_PRACTICE.startBalance - 1000);
    expect(after.session!.challenge).toEqual(after.challenge);
  });

  it("restores the same tick paused after a reload", async () => {
    const first = await started();
    playUntil(first, at("08:46:30"));
    first.getState().setForm({ stopPts: 30 });
    first.getState().place(-1);
    // 暫停後馬上再播，只能有一個播放迴圈在推時鐘。
    first.getState().pause();
    first.getState().play();
    const t0 = first.getState().simMs;
    runFrame(0);
    runFrame(20000);
    expect(first.getState().simMs).toBe(t0 + 20000);
    const before = first.getState();
    expect(before.phase.kind).toBe("playing");
    expect(before.session!.broker.position).not.toBeNull();

    const reloaded = makeStore();
    await reloaded.getState().init();
    const after = reloaded.getState();
    expect(after.phase.kind).toBe("paused");
    expect(after.session).toEqual(before.session);
    expect(after.challenge).toEqual(before.challenge);
    expect(after).toMatchObject({ simMs: before.simMs, tab: "trading" });
  });

  it("keeps the save when a restore fails and recovers on retry", async () => {
    const first = await started();
    playUntil(first, at("08:46:30"));
    first.getState().pause();
    const saved = storage.get(STORAGE_KEY);
    const dayFile = `days/${first.getState().session!.dayId}.json`;

    failOnce.add(dayFile);
    const reloaded = makeStore();
    await reloaded.getState().init();
    expect(reloaded.getState().phase.kind).toBe("error");
    expect(storage.get(STORAGE_KEY)).toBe(saved);

    await reloaded.getState().retry();
    expect(reloaded.getState().phase.kind).toBe("paused");
    expect(reloaded.getState().session).toEqual(first.getState().session);
  });

  it("closing the day switches to review unless the challenge failed", async () => {
    const store = await started();
    const firstDay = store.getState().session!.dayId;
    store.getState().setSpeed(8);
    playUntil(store, at("08:45:00"));
    runFrame(3 * 3600 * 1000);
    let s = store.getState();
    expect(s.session!.done).toBe(true);
    expect(s).toMatchObject({ phase: { kind: "closed" }, tab: "review" });
    expect(s.challenge!.days).toHaveLength(1);
    expect(frames).toHaveLength(0);

    await s.startDay();
    s = store.getState();
    expect(s).toMatchObject({ phase: { kind: "paused" }, tab: "trading" });
    expect(s.session!.dayNo).toBe(2);
    expect(s.session!.dayId).not.toBe(firstDay);

    const passing = await started({ ...MTX_50K_PRACTICE, profitTarget: 0, minDays: 0, consistencyRatio: undefined });
    passing.getState().setSpeed(8);
    playUntil(passing, at("08:45:00"));
    runFrame(3 * 3600 * 1000);
    expect(passing.getState().challenge!.status).toBe("passed");
    expect(passing.getState()).toMatchObject({ phase: { kind: "closed" }, tab: "review" });

    const failing = await started({ ...MTX_50K_PRACTICE, maxLoss: 2000 });
    playUntil(failing, at("09:19:30"));
    failing.getState().setForm({ stopPts: 100 });
    failing.getState().place(1);
    expect(failing.getState().session!.broker.position).not.toBeNull();
    runFrame(3600 * 1000);
    const f = failing.getState();
    expect(f.challenge!.status).toBe("failed");
    expect(f).toMatchObject({ phase: { kind: "closed" }, tab: "trading" });
  });

  it("close and review plays out the rest of the day", async () => {
    const store = await started();
    playUntil(store, at("08:50:00"));
    store.getState().closeAndReview();
    expect(store.getState()).toMatchObject({ phase: { kind: "closed" }, tab: "review" });
    expect(store.getState().session!.done).toBe(true);
  });

  it("shows no data when the index is missing", async () => {
    indexMissing = true;
    const store = makeStore();
    await store.getState().init();
    expect(store.getState()).toMatchObject({ phase: { kind: "no-data", reason: "missing" }, tab: "trading" });
  });
});
