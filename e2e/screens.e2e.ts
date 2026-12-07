import { expect, test } from "@playwright/test";
import { closeDay, region, setOrder, startChallenge, stepUntil, tab } from "./helpers";

// 產出給人看的截圖（終點線 C8），不做斷言比對；只在 SCREENS=1 時跑，平常的 e2e 不改寫 docs/。
const DIR = "docs/practice-ui/screens";

test("screens for review", async ({ page }) => {
  test.skip(!process.env.SCREENS, "set SCREENS=1 to write screenshots");
  const shot = (name: string) => page.screenshot({ path: `${DIR}/${name}.png`, fullPage: true, animations: "disabled" });

  await startChallenge(page);
  await setOrder(page, "30", "2");
  await stepUntil(page, "08:50");
  await page.keyboard.press("b");
  await stepUntil(page, "08:55");
  await page.keyboard.press("f");
  await stepUntil(page, "09:10");
  await page.keyboard.press("b");
  await stepUntil(page, "09:15");
  await expect(region(page, "部位")).toBeVisible();
  await shot("1-trading");

  await closeDay(page);
  await page.getByLabel("策略").first().fill("開盤區間");
  await page.getByRole("radio", { name: "否" }).first().check();
  await page.getByLabel("情緒").first().fill("急躁");
  await page.getByLabel("策略").nth(1).fill("突破");
  await page.getByRole("radio", { name: "是" }).nth(1).check();
  await page.getByLabel("備註").nth(1).fill("等到站上 20000 才進場");
  await shot("2-review");

  await tab(page, "統計").click();
  await expect(page.locator("[data-points]")).toBeVisible();
  await shot("3-stats");

  await tab(page, "考核").click();
  await shot("4-challenge");
});
