// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MTX } from "../../instruments";
import { newChallenge } from "../../rules";
import { MTX_50K_PRACTICE } from "../../rules/presets";
import { useStore } from "../store";
import { SetupPage } from "./SetupPage";

// jsdom 環境下 import.meta.url 不是 file:，改用相對 repo 根目錄的路徑（vitest 從根目錄跑）。
const FIXTURES = "e2e/fixtures/data/";
const personal = { riskPerTrade: 10000, dailyLossLimit: 20000, maxTradesPerDay: 5 };

beforeEach(() => {
  vi.stubGlobal("requestAnimationFrame", () => 0);
  vi.stubGlobal("fetch", async (url: string) => new Response(readFileSync(FIXTURES + url.replace(/^\/data\//, ""))));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  localStorage.clear();
});

describe("SetupPage", () => {
  it("setup form starts a challenge with edited rules", async () => {
    await useStore.getState().init();
    render(<SetupPage />);
    expect((screen.getByRole("option", { name: /MNQ/ }) as HTMLOptionElement).disabled).toBe(true);
    fireEvent.change(screen.getByLabelText("獲利目標"), { target: { value: "5000" } });
    fireEvent.change(screen.getByLabelText("每筆風險"), { target: { value: "8000" } });
    fireEvent.click(screen.getByLabelText("開盤 90 分鐘"));
    fireEvent.click(screen.getByRole("button", { name: "開始考核" }));
    await waitFor(() => expect(useStore.getState().phase).toMatchObject({ kind: "paused" }));
    const c = useStore.getState().challenge!;
    expect(c).toMatchObject({ status: "active", instrument: { symbol: "MTX" }, personal: { riskPerTrade: 8000 } });
    expect(c.ruleSet).toMatchObject({ name: "小台 50K 練習", profitTarget: 5000, maxLoss: MTX_50K_PRACTICE.maxLoss, flatTime: "10:15" });
  });

  it("used-up data shows the fetch command and blocks the next day", () => {
    useStore.setState({ challenge: newChallenge("c1", MTX_50K_PRACTICE, personal, MTX), session: null, phase: { kind: "no-data", reason: "used-up" } });
    render(<SetupPage />);
    expect(screen.getByRole("status").textContent).toContain("python3 scripts/fetch_taifex.py");
    expect((screen.getByRole("button", { name: "開始下一天" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("settlement offers only a new challenge", () => {
    const failed = { ...newChallenge("c2", MTX_50K_PRACTICE, personal, MTX), status: "failed" as const };
    useStore.setState({ challenge: failed, session: null, phase: { kind: "closed" }, index: [] });
    render(<SetupPage />);
    expect(screen.getByText("失敗")).toBeTruthy();
    expect(screen.getAllByRole("button").map((b) => b.textContent)).toEqual(["開新考核"]);
    fireEvent.click(screen.getByRole("button", { name: "開新考核" }));
    expect(useStore.getState().challenge).toBeNull();
    expect(screen.getByRole("button", { name: "開始考核" })).toBeTruthy();
  });
});
