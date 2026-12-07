import type { RejectReason } from "../../broker";
import type { createDay } from "../../day";
import type { canPlace, suggestQty } from "../../rules";
import type { ExitReason } from "../../types";

// act 自己的拒絕代碼在引擎裡是 string，這裡手列。
type ActReason = "day-closed" | "challenge-closed" | "no-tick" | "no-position";
type EngineReason =
  | RejectReason
  | Extract<ReturnType<typeof canPlace>, { ok: false }>["reason"]
  | Extract<ReturnType<typeof createDay>, { rejected: string }>["rejected"]
  | NonNullable<ReturnType<typeof suggestQty>["reason"]>
  | ActReason;

const TEXT: Record<EngineReason, string> = {
  "stop-required": "停損必填",
  "bad-stop": "停損價位不正確",
  "position-open": "已有部位，先平倉",
  "bad-qty": "口數必須是正整數",
  "bad-target": "停利設定不正確",
  "day-locked": "今日已鎖定",
  "trades-limit": "已達今日筆數上限",
  "max-contracts": "超過口數上限",
  "risk-over-limit": "超過每筆風險上限",
  "day-closed": "今日已收盤",
  "challenge-closed": "考核已結束",
  "no-tick": "尚未開始播放",
  "no-position": "目前沒有部位",
  "no-ticks": "這天沒有盤中資料",
  "stop-too-wide": "停損太寬",
};

export const reasonText = (code: string): string => (Object.hasOwn(TEXT, code) ? TEXT[code as EngineReason] : code);

export const EXIT_TEXT: Record<ExitReason, string> = { stop: "停損", target: "停利", manual: "手動平倉", flat: "收盤平倉", breach: "觸底", "daily-limit": "當日上限" };
