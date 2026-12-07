import { expect, test } from "@playwright/test";
import { chart, clock, closeDay, peek, playBtn, region, setOrder, startChallenge, stepOnce, tab } from "./helpers";

test("shows the fetch command when there is no data", async ({ page }) => {
  await page.route("**/data/index.json", (r) => r.fulfill({ status: 404 }));
  await page.goto("/");
  await expect(tab(page, "交易")).toHaveAttribute("aria-selected", "true");
  await expect(page.getByText("python3 scripts/fetch_taifex.py")).toBeVisible();
  await expect(chart(page)).toHaveCount(0);
});

test("shows a skeleton while the day file loads", async ({ page }) => {
  let release!: () => void;
  const gate = new Promise<void>((r) => (release = r));
  await page.route("**/data/days/*.json", async (r) => {
    await gate;
    await r.continue();
  });
  await startChallenge(page, {}, false);
  await expect(page.getByRole("status", { name: "載入中" })).toBeVisible();
  await expect(playBtn(page)).toBeDisabled();
  release();
  await expect(chart(page)).toBeVisible();
  await expect(page.getByRole("status", { name: "載入中" })).toHaveCount(0);
  await expect(playBtn(page)).toBeEnabled();
});

test("recovers from a failed day load", async ({ page }) => {
  let calls = 0;
  await page.route("**/data/days/*.json", (r) => (calls++ === 0 ? r.fulfill({ status: 500, body: "boom" }) : r.continue()));
  await startChallenge(page, {}, false);
  await expect(page.getByRole("alert")).toBeVisible();
  await expect(chart(page)).toHaveCount(0);
  await page.getByRole("button", { name: "重試" }).click();
  await expect(chart(page)).toBeVisible();
  await expect(page.getByRole("alert")).toHaveCount(0);
});

test("reload restores the same tick", async ({ page }) => {
  await startChallenge(page);
  await setOrder(page, "30");
  await playBtn(page).click();
  await expect.poll(async () => (await peek(page)).i).toBeGreaterThan(0);
  await page.getByRole("button", { name: "做多" }).click();
  await expect(region(page, "部位")).toBeVisible();
  await playBtn(page).click();
  await expect(playBtn(page)).toHaveAttribute("aria-pressed", "false");

  const snap = async () => ({
    clock: await clock(page).textContent(),
    position: await region(page, "部位").innerText(),
    account: await region(page, "帳戶與規則").innerText(),
    trades: await page.getByRole("table", { name: "今日交易" }).innerText(),
  });
  const before = await snap();
  await page.reload();
  await expect(chart(page)).toBeVisible();
  await expect(clock(page)).toHaveText(before.clock!);
  expect(await snap()).toEqual(before);
  await expect(playBtn(page)).toHaveAttribute("aria-pressed", "false");
});

test("shortcuts drive play order flatten and next bar", async ({ page }) => {
  await startChallenge(page);
  const stop = page.getByLabel("停損（點）");
  await stop.click();
  await page.keyboard.type("30");
  await page.keyboard.press("Escape");
  await expect(stop).not.toBeFocused();
  await expect(stop).toHaveValue("30");

  await page.keyboard.press("Space");
  await expect(playBtn(page)).toHaveAttribute("aria-pressed", "true");
  await expect.poll(async () => (await peek(page)).i).toBeGreaterThan(0);
  await page.keyboard.press("Space");
  await expect(playBtn(page)).toHaveAttribute("aria-pressed", "false");

  await page.keyboard.press("b");
  await expect(region(page, "部位")).toContainText("多");
  await page.keyboard.press("f");
  await expect(region(page, "部位")).toHaveCount(0);
  await expect(page.getByRole("table", { name: "今日交易" })).toContainText("手動平倉");

  // 開盤 13 分鐘每 6 秒一筆，下一根一定是下一分鐘的 :00。
  const [h, m] = (await clock(page).textContent())!.split(":").map(Number);
  const next = h * 60 + m + 1;
  await page.keyboard.press("ArrowRight");
  await expect(clock(page)).toHaveText(`${String(Math.floor(next / 60)).padStart(2, "0")}:${String(next % 60).padStart(2, "0")}:00`);
});

test("shortcuts do not fire while typing", async ({ page }) => {
  await startChallenge(page);
  await setOrder(page, "30");
  await stepOnce(page);
  await page.keyboard.press("b");
  await expect(region(page, "部位")).toBeVisible();
  await page.keyboard.press("f");
  await closeDay(page);
  await expect(tab(page, "檢討")).toHaveAttribute("aria-selected", "true");

  const note = page.getByLabel("備註");
  await note.click();
  await page.keyboard.type("bsf ");
  await expect(note).toHaveValue("bsf ");
  await expect(note).toBeFocused();
  const s = await peek(page);
  // B/S/F 若觸發，收盤後的 act 會留下 day-closed 拒絕。
  expect({ trades: s.trades.length, position: s.position, rejection: s.rejection }).toEqual({ trades: 1, position: false, rejection: null });
  await expect(playBtn(page)).toHaveAttribute("aria-pressed", "false");
});

test("focus lands on the stop input after a stop rejection", async ({ page }) => {
  await startChallenge(page);
  await stepOnce(page);
  await page.keyboard.press("b");
  await expect(region(page, "下單")).toContainText("停損必填");
  await expect(page.getByLabel("停損（點）")).toBeFocused();
});
