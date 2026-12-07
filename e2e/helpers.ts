import { expect, type Page } from "@playwright/test";

// 檔名不是 *.e2e.ts，Playwright 不會當成測試檔。
type Snapshot = { i: number; done: boolean; simMs: number; dayId: string | null; trades: { tags: Record<string, unknown> }[]; position: boolean; rejection: string | null };

// 讀 dev 模式掛在 window.__store 的狀態（design 的測試接點），只讀不寫。
export const peek = (page: Page): Promise<Snapshot> =>
  page.evaluate(() => {
    const s = (window as unknown as { __store: { getState: () => any } }).__store.getState();
    return { i: s.session?.i ?? 0, done: !!s.session?.done, simMs: s.simMs, dayId: s.session?.dayId ?? null, trades: s.challenge?.trades ?? [], position: !!s.session?.broker.position, rejection: s.lastRejection?.code ?? null };
  });

export const clock = (page: Page) => page.locator(".clock");
export const chart = (page: Page) => page.getByRole("img", { name: "K 線圖" });
export const playBtn = (page: Page) => page.getByRole("button", { name: "播放／暫停" });
export const region = (page: Page, name: string) => page.getByRole("region", { name });
export const tab = (page: Page, name: string) => page.getByRole("tab", { name });

// 從考核頁開始一次考核並等日檔載入；fields 以欄位標籤改預設值。
export async function startChallenge(page: Page, fields: Record<string, string> = {}, wait = true) {
  await page.goto("/");
  const start = page.getByRole("button", { name: "開始考核" });
  await start.waitFor();
  for (const [label, value] of Object.entries(fields)) await page.getByLabel(label, { exact: true }).fill(value);
  await start.click();
  if (wait) await expect(chart(page)).toBeVisible();
}

// 停損、停利填好後按 Escape 離開輸入框，讓快捷鍵生效。
export async function setOrder(page: Page, stopPts: string, targetR?: string) {
  await page.getByLabel("停損（點）").fill(stopPts);
  if (targetR) {
    await page.getByLabel("單位").selectOption("r");
    await page.getByLabel("停利").fill(targetR);
  }
  await page.keyboard.press("Escape");
}

// 按一次「下一根」並等 store 前進。
export async function stepOnce(page: Page) {
  const { i } = await peek(page);
  await page.getByRole("button", { name: "下一根" }).click();
  await expect.poll(async () => (await peek(page)).i).toBeGreaterThan(i);
}

export async function stepUntil(page: Page, hhmm: string) {
  const [h, m] = hhmm.split(":").map(Number);
  const ms = (h * 60 + m) * 60000;
  for (let s = await peek(page); s.simMs < ms && !s.done; s = await peek(page)) await stepOnce(page);
}

// 一根一根播到收盤。
export async function closeDay(page: Page) {
  while (!(await peek(page)).done) await stepOnce(page);
}

// 停損 30 點、停利 2R，09:10 起漲時做多，播到停利出場。
export async function winningTrade(page: Page) {
  await setOrder(page, "30", "2");
  await stepUntil(page, "09:10");
  await page.keyboard.press("b");
  await expect(region(page, "部位")).toBeVisible();
  while ((await peek(page)).position) await stepOnce(page);
}

// 最大虧損 1000、不設每日上限，09:10 起漲時做空，以 8x 播放直到觸底。
export async function breachDay(page: Page) {
  await startChallenge(page, { 最大虧損: "1000", 每日虧損上限: "" });
  await setOrder(page, "30");
  await stepUntil(page, "09:10");
  await page.keyboard.press("s");
  await expect(region(page, "部位")).toBeVisible();
  await page.getByLabel("速度").selectOption("8");
  await playBtn(page).click();
  await expect(page.locator(".top .pill")).toHaveText("失敗", { timeout: 20_000 });
}
