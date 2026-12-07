import type { Challenge } from "../../types";

export const canStartNextDay = (challenge: Challenge, dayNo: number): boolean =>
  challenge.trades.every((t) => t.day !== dayNo || typeof t.tags.followedRules === "boolean");
