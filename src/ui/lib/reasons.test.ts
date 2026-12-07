import { describe, expect, it } from "vitest";
import { reasonText } from "./reasons";

// broker、canPlace、act、createDay 的所有拒絕代碼，加上 suggestQty 的 stop-too-wide。
const codes = [
  "stop-required", "bad-stop", "position-open", "bad-qty", "bad-target",
  "day-locked", "trades-limit", "max-contracts", "risk-over-limit",
  "day-closed", "challenge-closed", "no-tick", "no-position", "no-ticks", "stop-too-wide",
];

describe("reasons", () => {
  it("every engine rejection has Chinese text", () => {
    for (const code of codes) expect(reasonText(code), code).toMatch(/[一-鿿]/);
    expect(reasonText("something-new")).toBe("something-new");
  });
});
