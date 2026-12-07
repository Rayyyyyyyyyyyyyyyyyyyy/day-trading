import { describe, expect, it } from "vitest";
import { hhmmToMs } from "../../feed";
import { MNQ, MTX } from "../../instruments";
import { clocks } from "./clock";

describe("clock", () => {
  it("MNQ shows exchange and Taiwan time across DST", () => {
    expect(clocks(hhmmToMs("09:30"), MNQ, "2026-07-15")).toEqual({ exchange: "09:30:00", taiwan: "21:30:00" });
    expect(clocks(hhmmToMs("09:30"), MNQ, "2026-01-15")).toEqual({ exchange: "09:30:00", taiwan: "22:30:00" });
  });

  it("MTX shows one clock", () => {
    expect(clocks(hhmmToMs("08:45") + 5000, MTX, "2026-01-15")).toEqual({ exchange: "08:45:05", taiwan: null });
  });
});
