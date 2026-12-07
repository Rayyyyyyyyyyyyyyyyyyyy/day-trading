import type { Session } from "../../day";
import { perContractRisk, suggestQty } from "../../rules";

export function preview(session: Session, input: { stopPts: number; qty?: number }) {
  const { challenge: c, instrument } = session;
  const s = suggestQty(instrument, c.personal.riskPerTrade, input.stopPts, c.ruleSet.maxContracts);
  const qty = input.qty ?? s.qty;
  const risk = qty * s.perContractRisk;
  return {
    suggested: s.qty,
    reason: s.reason,
    qty,
    risk,
    // 1R 不含滑價與手續費，和 broker 的 risk1R 同義，交易的 R 值以此為分母。
    oneR: qty * perContractRisk({ ...instrument, slippageTicks: 0, feePerSide: 0 }, input.stopPts),
    roomAfter: c.balance - c.floor - risk,
  };
}
