import { it, expect } from "vitest";
import { MTX, MNQ } from "./instruments";

it("instruments hold their values", () => {
  expect(MTX).toEqual({ symbol: "MTX", currency: "TWD", pointValue: 50, tickSize: 1, feePerSide: 50, slippageTicks: 1, timeZone: "Asia/Taipei", sessionStart: "08:45", flatTime: "13:40" });
  expect(MNQ).toEqual({ symbol: "MNQ", currency: "USD", pointValue: 2, tickSize: 0.25, feePerSide: 0.5, slippageTicks: 1, timeZone: "America/New_York", sessionStart: "09:30", flatTime: "16:10" });
});
