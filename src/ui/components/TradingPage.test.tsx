// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { act, createDay, step, type Session } from "../../day";
import type { Order } from "../../broker";
import { hhmmToMs } from "../../feed";
import { MTX } from "../../instruments";
import { newChallenge } from "../../rules";
import { MTX_50K_PRACTICE } from "../../rules/presets";
import type { Challenge } from "../../types";
import { fmtMoney, fmtSigned } from "../lib/format";
import { useStore, type OrderForm } from "../store";
import { AccountPanel } from "./AccountPanel";
import { OrderPanel } from "./OrderPanel";
import { PositionPanel } from "./PositionPanel";
import { TradesTable } from "./TradesTable";
import { TradingTopBar, useUpDown } from "./TradingPage";

afterEach(cleanup);

const personal = { riskPerTrade: 10000, dailyLossLimit: 20000, maxTradesPerDay: 5 };
const fresh = (p = personal) => newChallenge("c1", MTX_50K_PRACTICE, p, MTX);

// 每分鐘一筆；最後一筆會觸發收盤，所以測試只走到倒數第二筆之前。
function day(prices: number[], c: Challenge = fresh()): Session {
  const t0 = hhmmToMs("08:45");
  return createDay(c, { id: "d1", symbol: "MTX", contract: "x", ticks: prices.map((p, k) => [t0 + k * 60000, p, 1]) }, MTX) as Session;
}
const next = (s: Session) => step(s).session;
function place(s: Session, order: Order) {
  const r = act(s, { type: "place", order });
  expect(r.rejected).toBeUndefined();
  return r.session;
}

const FORM: OrderForm = { stopPts: 30, targetMode: "none", targetValue: null, qtyOverride: null };
const noop = () => {};
const orderPanel = (session: Session, extra: Partial<Parameters<typeof OrderPanel>[0]> = {}) =>
  render(<OrderPanel session={session} form={FORM} rejection={null} onForm={noop} onPlace={noop} onCloseAndReview={noop} onSettlement={noop} {...extra} />);
const btn = (name: string) => screen.getByRole("button", { name }) as HTMLButtonElement;
const value = (label: string, scope: HTMLElement = document.body) => within(scope).getByText(label).nextElementSibling!.textContent;

// 一筆停損（−700）、一筆停利（+150）、一筆持倉中（+100）。
function threeTrades() {
  let s = next(day([20000, 19990, 20000, 19990, 20000, 20003, 20003, 20003]));
  s = next(place(s, { side: 1, qty: 1, stop: { pts: 10 } }));
  s = next(s);
  s = next(place(s, { side: -1, qty: 1, stop: { pts: 10 }, target: { pts: 5 } }));
  s = next(s);
  return next(place(s, { side: 1, qty: 1, stop: { pts: 10 } }));
}

it("stop too wide disables orders", () => {
  orderPanel(next(day([20000, 20000, 20000])), { form: { ...FORM, stopPts: 500 } });
  expect(screen.getByRole("status").textContent).toBe("停損太寬");
  expect(btn("做多").disabled).toBe(true);
  expect(btn("做空").disabled).toBe(true);
});

it("rejection reason shows under the buttons", () => {
  const onPlace = vi.fn();
  orderPanel(next(day([20000, 20000, 20000])), { rejection: { code: "risk-over-limit" }, onPlace });
  const reason = screen.getByText("超過每筆風險上限");
  expect(btn("做空").compareDocumentPosition(reason) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(screen.queryByRole("dialog")).toBeNull();
  fireEvent.click(btn("做多"));
  expect(onPlace).toHaveBeenCalledWith(1);
});

it("holding a position disables new orders", () => {
  let s = next(day([20000, 20010, 20010, 20010]));
  s = next(place(s, { side: 1, qty: 2, stop: { pts: 30 }, target: { pts: 60 } }));
  const onFlatten = vi.fn();
  render(<PositionPanel session={s} onFlatten={onFlatten} onMoveStopToEntry={noop} />);
  orderPanel(s);

  // 進場 20000 + 1 跳滑價；未實現 = 9 點 × 50 × 2 口，R = 900 / (30 點 × 50 × 2)。
  expect(screen.getByText("多 2 @ 20,001")).toBeTruthy();
  expect(screen.getByText("停損 19,971")).toBeTruthy();
  const pos = screen.getByRole("region", { name: "部位" });
  expect(value("停利", pos)).toBe("20,061");
  expect(value("未實現", pos)).toBe("▲ +900 · +0.30R");
  expect(btn("做多").disabled).toBe(true);
  expect(btn("做空").disabled).toBe(true);
  expect(screen.getByRole("status").textContent).toContain("已有部位");
  fireEvent.click(btn("平倉"));
  expect(onFlatten).toHaveBeenCalled();
});

it("account panel shows engine values", () => {
  let s = next(day([20000, 19990, 20000, 20000]));
  s = next(place(s, { side: 1, qty: 1, stop: { pts: 10 } }));
  const c = s.challenge;
  expect(s.realized).toBeLessThan(0);
  render(<AccountPanel session={s} />);
  expect(value("餘額")).toBe(fmtMoney(c.balance));
  expect(value("權益")).toBe(fmtMoney(c.balance));
  expect(value("底線")).toBe(fmtMoney(c.floor));
  expect(value("距底線")).toBe(fmtMoney(c.balance - c.floor));
  expect(value("當日 / 上限")).toBe(`${fmtSigned(s.realized)} / −20,000`);
  expect(value("筆數")).toBe("1 / 5");
});

it("trades table lists today's trades", () => {
  render(<TradesTable session={threeTrades()} />);
  const rows = screen.getAllByRole("row").slice(1).map((r) => [...r.querySelectorAll("td")].map((td) => td.textContent));
  expect(rows.map((r) => [r[7], r[8], r[9]])).toEqual([
    ["▼ −700", "−1.40", "停損"],
    ["▲ +150", "+0.30", "停利"],
    ["▲ +100", "+0.20", "持倉中"],
  ]);
});

it("colour convention follows the setting", () => {
  const style = document.head.appendChild(document.createElement("style"));
  style.textContent = readFileSync("src/ui/theme.css", "utf8");
  const s = threeTrades();
  function Page({ redUp }: { redUp: boolean }) {
    useUpDown(redUp);
    return <TradesTable session={s} />;
  }
  const { rerender } = render(<Page redUp />);
  const cell = screen.getByText("▲ +150");
  expect(getComputedStyle(cell).color).toBe("rgb(239, 83, 80)"); // --red
  rerender(<Page redUp={false} />);
  expect(getComputedStyle(cell).color).toBe("rgb(38, 166, 154)"); // --green
  expect(cell.textContent).toBe("▲ +150");
  style.remove();
  delete document.documentElement.dataset.updown;
});

it("warns at 25 percent room", () => {
  // 底線 1,200,000；餘額 1,212,500 時距底線 12,500 = 最大虧損 50,000 的 25%。
  const s = next(day([20000, 20000, 20000], { ...fresh(), balance: 1212500 }));
  useStore.setState({ session: s, challenge: s.challenge, phase: { kind: "paused" } });
  render(<><TradingTopBar /><AccountPanel session={s} /></>);
  expect(value("距底線")).toBe("12,500");
  expect(screen.getByText("距底線").parentElement!.classList.contains("warn")).toBe(true);
  expect(screen.getByText(/距底線剩 25%/)).toBeTruthy();
  expect(screen.queryByRole("dialog")).toBeNull();

  cleanup();
  const ok = next(day([20000, 20000, 20000], { ...fresh(), balance: 1212550 }));
  useStore.setState({ session: ok, challenge: ok.challenge });
  render(<><TradingTopBar /><AccountPanel session={ok} /></>);
  expect(screen.getByText("距底線").parentElement!.classList.contains("warn")).toBe(false);
  expect(screen.queryByText(/距底線剩 25%/)).toBeNull();
});

it("locked day replaces the order panel", () => {
  // 個人每日上限 500，一筆停損 −700 就鎖定。
  let s = next(day([20000, 19990, 20000, 20000], fresh({ ...personal, dailyLossLimit: 500 })));
  s = next(place(s, { side: 1, qty: 1, stop: { pts: 10 } }));
  expect(s.locked).toBe(true);
  const onCloseAndReview = vi.fn();
  orderPanel(s, { onCloseAndReview });
  expect(screen.getByText(/今日已鎖定/).textContent).toBe("今日已鎖定：當日損益 ▼ −700 已達上限 −500");
  expect(screen.queryByRole("button", { name: "做多" })).toBeNull();
  fireEvent.click(btn("收盤並檢討"));
  expect(onCloseAndReview).toHaveBeenCalled();
});
