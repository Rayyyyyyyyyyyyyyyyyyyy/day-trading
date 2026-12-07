import { expect, test } from "@playwright/test";
import { breachDay, closeDay, region, setOrder, startChallenge, stepOnce, stepUntil, tab, winningTrade } from "./helpers";

test("a challenge runs to a pass", async ({ page }) => {
  await startChallenge(page, { 獲利目標: "1000", 最少交易天數: "2" });
  for (const day of [1, 2]) {
    await expect(page.locator(".top")).toContainText(`第 ${day} 天`);
    await winningTrade(page);
    await closeDay(page);
    await expect(tab(page, "檢討")).toHaveAttribute("aria-selected", "true");
    await page.getByRole("radio", { name: "是" }).check();
    if (day === 1) {
      await expect(page.locator(".top .pill")).toHaveText("進行中");
      await page.getByRole("button", { name: "開始下一天" }).click();
      await expect(tab(page, "交易")).toHaveAttribute("aria-selected", "true");
    }
  }
  await expect(page.locator(".top .pill")).toHaveText("通過");
  await tab(page, "考核").click();
  await expect(region(page, "結算報告")).toContainText("通過");
  await expect(page.getByRole("button", { name: "開新考核" })).toBeVisible();
});

test("a breach ends in a failed settlement", async ({ page }) => {
  await breachDay(page);
  await page.getByRole("link", { name: "查看結算" }).click();
  await expect(tab(page, "考核")).toHaveAttribute("aria-selected", "true");
  await expect(region(page, "結算報告")).toContainText("失敗");
  await expect(page.getByRole("button", { name: "開新考核" })).toBeVisible();
  await expect(page.getByRole("button", { name: "開始下一天" })).toHaveCount(0);
  await tab(page, "檢討").click();
  await expect(page.getByRole("button", { name: "開始下一天" })).toHaveCount(0);
});

test("equity curve shows equity and floor", async ({ page }) => {
  await startChallenge(page);
  await setOrder(page, "30");
  await stepUntil(page, "09:10");
  for (let n = 0; n < 2; n++) {
    await page.keyboard.press("b");
    await expect(region(page, "部位")).toBeVisible();
    await stepOnce(page);
    await page.keyboard.press("f");
    await expect(region(page, "部位")).toHaveCount(0);
  }
  await tab(page, "統計").click();
  await expect(page.locator("[data-points]")).toHaveAttribute("data-points", "equity:2,floor:2");
});
