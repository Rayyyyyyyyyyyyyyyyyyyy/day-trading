import type { Instrument } from "./types";

// feePerSide 為 assumption（券商費率未查證），可在此調整。
export const MTX: Instrument = { symbol: "MTX", currency: "TWD", pointValue: 50, tickSize: 1, feePerSide: 50, slippageTicks: 1, timeZone: "Asia/Taipei", sessionStart: "08:45", flatTime: "13:40" };
// feePerSide 為 assumption（券商費率未查證），可在此調整。
export const MNQ: Instrument = { symbol: "MNQ", currency: "USD", pointValue: 2, tickSize: 0.25, feePerSide: 0.5, slippageTicks: 1, timeZone: "America/New_York", sessionStart: "09:30", flatTime: "16:10" };
