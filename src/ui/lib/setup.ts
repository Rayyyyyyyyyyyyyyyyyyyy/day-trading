import { hhmmToMs } from "../../feed";
import { APEX_50K_EOD, MTX_50K_PRACTICE, TOPSTEP_50K } from "../../rules/presets";
import type { Instrument, RuleSet } from "../../types";
import { hms } from "./clock";

const PRESETS: Record<string, RuleSet[]> = { MTX: [MTX_50K_PRACTICE], MNQ: [TOPSTEP_50K, APEX_50K_EOD] };

export const presetsFor = (symbol: string): RuleSet[] => PRESETS[symbol] ?? [];

export type PracticeLength = "full" | "open90";

// 完整日盤不設 flatTime，沿用商品收盤；開盤 90 分鐘設為開盤加 90 分。
export function applyLength({ flatTime: _, ...ruleSet }: RuleSet, instrument: Instrument, length: PracticeLength): RuleSet {
  return length === "full" ? ruleSet : { ...ruleSet, flatTime: hms(hhmmToMs(instrument.sessionStart) + 90 * 60000).slice(0, 5) };
}
