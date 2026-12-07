import { describe, expect, it } from "vitest";
import { MTX } from "../../instruments";
import { MTX_50K_PRACTICE } from "../../rules/presets";
import { applyLength, presetsFor } from "./setup";

describe("setup", () => {
  it("presets follow the instrument", () => {
    expect(presetsFor("MTX").map((r) => r.name)).toEqual(["小台 50K 練習"]);
    expect(presetsFor("MNQ").map((r) => r.name)).toEqual(["Topstep 50K", "Apex 50K EOD"]);
  });

  it("ninety-minute practice sets flat time", () => {
    expect(applyLength(MTX_50K_PRACTICE, MTX, "open90").flatTime).toBe("10:15");
    expect("flatTime" in applyLength({ ...MTX_50K_PRACTICE, flatTime: "10:15" }, MTX, "full")).toBe(false);
  });
});
