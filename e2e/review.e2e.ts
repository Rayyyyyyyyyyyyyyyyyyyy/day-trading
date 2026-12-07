import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { closeDay, peek, region, startChallenge, tab, winningTrade } from "./helpers";

const index: { id: string; date: string }[] = JSON.parse(readFileSync("e2e/fixtures/data/index.json", "utf8"));

test("closing the day opens review with the real date", async ({ page }) => {
  await startChallenge(page);
  await winningTrade(page);
  const pnl = await page.getByRole("table", { name: "今日交易" }).locator("tbody tr td").nth(7).innerText();
  await closeDay(page);
  await expect(tab(page, "檢討")).toHaveAttribute("aria-selected", "true");
  const { dayId } = await peek(page);
  const date = index.find((e) => e.id === dayId)!.date;
  const summary = region(page, "當日摘要");
  await expect(summary.getByRole("heading")).toContainText(`真實日期 ${date}`);
  await expect(summary.locator(".row", { hasText: "當日損益" })).toContainText(pnl);
});

test("tags are saved to the trade", async ({ page }) => {
  await startChallenge(page);
  await winningTrade(page);
  await closeDay(page);
  await page.getByLabel("策略").fill("突破");
  await page.getByRole("radio", { name: "是" }).check();
  await page.getByLabel("情緒").fill("冷靜");
  await page.getByLabel("備註").fill("照計畫出場");
  const tags = { setup: "突破", followedRules: true, emotion: "冷靜", note: "照計畫出場" };
  expect((await peek(page)).trades[0].tags).toEqual(tags);

  await page.reload();
  await expect(page.getByLabel("策略")).toHaveValue("突破");
  expect((await peek(page)).trades[0].tags).toEqual(tags);
  await expect(page.getByRole("radio", { name: "是" })).toBeChecked();
  await expect(page.getByLabel("情緒")).toHaveValue("冷靜");
  await expect(page.getByLabel("備註")).toHaveValue("照計畫出場");
});
