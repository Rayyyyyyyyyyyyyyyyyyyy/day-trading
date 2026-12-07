import { describe, expect, it } from "vitest";
import { createDay, type Session } from "../../day";
import { MTX } from "../../instruments";
import { newChallenge, perContractRisk, suggestQty } from "../../rules";
import { MTX_50K_PRACTICE } from "../../rules/presets";
import { preview } from "./orderPreview";

const c = newChallenge("c1", MTX_50K_PRACTICE, { riskPerTrade: 10000, dailyLossLimit: 20000, maxTradesPerDay: 5 }, MTX);
const s = createDay(c, { id: "d1", symbol: "MTX", contract: "x", ticks: [[hhmm(8, 45), 20000, 1]] }, MTX) as Session;
function hhmm(h: number, m: number) { return (h * 60 + m) * 60000; }

describe("orderPreview", () => {
  it("preview uses the engine risk formulas", () => {
    const p = preview(s, { stopPts: 30 });
    const qty = suggestQty(MTX, 10000, 30, MTX_50K_PRACTICE.maxContracts).qty;
    expect(p.suggested).toBe(qty);
    expect(p.qty).toBe(qty);
    expect(p.risk).toBe(qty * perContractRisk(MTX, 30));
    expect(p.oneR).toBe(30 * MTX.pointValue * qty);
    expect(p.roomAfter).toBe(c.balance - c.floor - p.risk);

    const two = preview(s, { stopPts: 30, qty: 2 });
    expect(two).toMatchObject({ suggested: qty, qty: 2, risk: 2 * perContractRisk(MTX, 30) });
    expect(preview(s, { stopPts: 500 })).toMatchObject({ suggested: 0, reason: "stop-too-wide" });
  });
});
