// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MTX } from "../../instruments";
import { newChallenge } from "../../rules";
import { MTX_50K_PRACTICE } from "../../rules/presets";
import { computeStats } from "../../stats";
import type { Trade } from "../../types";
import { fmtStats } from "../lib/format";
import { useStore } from "../store";
import { StatsPage } from "./StatsPage";

// jsdom 沒有 canvas；圖表本身由 Playwright 驗證，這裡只換掉繪圖。
vi.mock("lightweight-charts", () => ({
  createChart: () => ({ addSeries: () => ({ setData: () => {} }), timeScale: () => ({ fitContent: () => {} }), remove: () => {} }),
  LineSeries: {},
  LineStyle: { Dashed: 2 },
  LineType: { WithSteps: 1 },
}));

afterEach(cleanup);

const base = newChallenge("c1", MTX_50K_PRACTICE, { riskPerTrade: 10000, dailyLossLimit: 20000, maxTradesPerDay: 5 }, MTX);
const closed = (id: string, day: number, pnl: number, r: number): Trade => ({ id, day, side: 1, qty: 1, entryTime: 33000000, entry: 20000, stop: 19980, initialStop: 19980, risk1R: 1000, exitTime: 33600000, exit: 20000, exitReason: "manual", pnl, r, floorAtExit: 1200000, tags: {} });
const show = (trades: Trade[]) => {
  useStore.setState({ challenge: { ...base, trades } });
  return render(<StatsPage />);
};
const valueOf = (label: string) => screen.getByText(label).nextElementSibling?.textContent;

describe("StatsPage", () => {
  it("stats page shows the engine statistics", () => {
    const trades = [closed("a", 1, 1500, 1.5), closed("b", 1, -700, -0.7), closed("c", 2, -700, -0.7), closed("d", 2, 1000, 1)];
    const { container } = show(trades);
    const f = fmtStats(computeStats(trades, base.ruleSet.startBalance));
    expect(valueOf("筆數")).toBe(f.count);
    expect(valueOf("勝率")).toBe(f.winRate);
    expect(valueOf("平均賺／賠")).toBe(`${f.avgWin} / ${f.avgLoss}`);
    expect(valueOf("期望值（R）")).toBe(f.expectancy);
    expect(valueOf("獲利因子")).toBe(f.profitFactor);
    expect(valueOf("最大回撤")).toBe(f.maxDrawdown);
    expect(valueOf("最長連敗")).toBe(f.longestLosingStreak);
    expect(container.querySelector("[data-points]")?.getAttribute("data-points")).toBe("equity:4,floor:4");

    cleanup();
    show([closed("a", 1, 1500, 1.5)]);
    expect(valueOf("獲利因子")).toBe("—");
    expect(valueOf("平均賺／賠")).toBe("▲ +1,500 / —");
  });

  it("stats page empty state", () => {
    const { container } = show([]);
    expect(screen.getByText(/完成第一筆交易後/)).toBeTruthy();
    expect(container.querySelector("[data-points]")).toBeNull();
  });
});
