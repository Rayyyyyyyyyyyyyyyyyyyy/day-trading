import { expect, test } from "@playwright/test";
import { breachDay, chart, clock, peek, playBtn, region, setOrder, startChallenge, stepOnce, stepUntil, tab } from "./helpers";

test("play advances the clock and pause stops it", async ({ page }) => {
  await startChallenge(page);
  const start = await clock(page).textContent();
  await page.getByLabel("速度").selectOption("8");
  await playBtn(page).click();
  await expect(playBtn(page)).toHaveAttribute("aria-pressed", "true");
  await expect(clock(page)).not.toHaveText(start!);
  await playBtn(page).click();
  await expect(playBtn(page)).toHaveAttribute("aria-pressed", "false");
  const paused = await clock(page).textContent();
  await page.waitForTimeout(600); // 8x 下 600ms 是 4.8 秒模擬時間，沒停的話時鐘會變
  await expect(clock(page)).toHaveText(paused!);
});

test("pressing buy twice opens one position", async ({ page }) => {
  await startChallenge(page);
  await setOrder(page, "30");
  await stepOnce(page);
  await page.keyboard.press("b");
  await page.keyboard.press("b");
  await expect(region(page, "部位")).toBeVisible();
  await expect(page.getByRole("table", { name: "今日交易" }).locator("tbody tr")).toHaveCount(1);
  await expect(region(page, "下單")).toContainText("已有部位，先平倉");
  const s = await peek(page);
  expect({ closed: s.trades.length, position: s.position }).toEqual({ closed: 0, position: true });
});

test("breach stops the day and shows failure", async ({ page }) => {
  await breachDay(page);
  await expect(playBtn(page)).toHaveAttribute("aria-pressed", "false");
  await expect(playBtn(page)).toBeDisabled();
  await expect(tab(page, "交易")).toHaveAttribute("aria-selected", "true");
  await expect(region(page, "下單")).toContainText("考核失敗");
  await expect(page.getByRole("link", { name: "查看結算" })).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("alertdialog")).toHaveCount(0);
});

test("chart draws position lines and markers", async ({ page }) => {
  await startChallenge(page);
  await setOrder(page, "30", "2");
  await stepUntil(page, "09:10");
  await page.keyboard.press("b");
  await expect(chart(page)).toHaveAttribute("data-lines", "entry,stop,target");
  await expect(chart(page)).toHaveAttribute("data-markers", "1");
  while ((await peek(page)).position) await stepOnce(page);
  await expect(chart(page)).toHaveAttribute("data-lines", "");
  await expect(chart(page)).toHaveAttribute("data-markers", "2");
  await expect(page.getByRole("table", { name: "今日交易" })).toContainText("停利");
});

test("timeframe switch rebuilds bars", async ({ page }) => {
  await startChallenge(page);
  while ((await chart(page).getAttribute("data-bars")) !== "12") await stepOnce(page);
  await page.getByRole("button", { name: "5分" }).click();
  await expect(chart(page)).toHaveAttribute("data-bars", "3");
});
