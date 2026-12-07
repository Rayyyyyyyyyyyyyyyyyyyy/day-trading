// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import type { Session } from "../../day";
import { MTX } from "../../instruments";
import { newChallenge } from "../../rules";
import { MTX_50K_PRACTICE } from "../../rules/presets";
import type { Trade } from "../../types";
import { useStore } from "../store";
import { ReviewPage } from "./ReviewPage";

afterEach(cleanup);

const trade: Trade = { id: "t1", day: 1, side: 1, qty: 2, entryTime: 33000000, entry: 20000, stop: 19980, initialStop: 19980, risk1R: 2000, exitTime: 33600000, exit: 19993, exitReason: "manual", pnl: -900, r: -0.45, floorAtExit: 1200000, tags: {} };

it("next day button follows the review gate", () => {
  const base = newChallenge("c1", MTX_50K_PRACTICE, { riskPerTrade: 10000, dailyLossLimit: 20000, maxTradesPerDay: 5 }, MTX);
  const challenge = { ...base, balance: 1249100, trades: [trade], days: [{ day: 1, dayId: "fx-day-a", pnl: -900, eodBalance: 1249100, locked: false, traded: true }] };
  // 檢討頁只讀 session 的 dayNo、dayId、done。
  const session = { challenge, dayNo: 1, dayId: "fx-day-a", done: true } as unknown as Session;
  useStore.setState({ challenge, session, index: [{ id: "fx-day-a", date: "2020-01-06", contract: "202001", open: null, high: null, low: null, close: null, rangePts: null, volume: null, flags: [] }] });

  render(<ReviewPage />);
  expect(screen.getByText(/2020-01-06/)).toBeTruthy();
  const next = screen.getByRole("button", { name: "開始下一天" }) as HTMLButtonElement;
  expect(next.disabled).toBe(true);

  fireEvent.click(screen.getByRole("radio", { name: "是" }));
  expect(useStore.getState().challenge!.trades[0].tags.followedRules).toBe(true);
  expect(next.disabled).toBe(false);
});
