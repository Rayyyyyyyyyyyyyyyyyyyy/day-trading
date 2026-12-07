import { defineConfig, devices } from "@playwright/test";

// 只跑 headless chromium、只連 localhost；資料用手寫 fixtures，不碰本機 data/。
export default defineConfig({
  testDir: "e2e",
  testMatch: "**/*.e2e.ts",
  fullyParallel: false,
  workers: 1,
  reporter: "line",
  use: { baseURL: "http://127.0.0.1:5174", viewport: { width: 1280, height: 800 }, trace: "off" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 800 } } }],
  webServer: {
    command: "node_modules/.bin/vite --host 127.0.0.1 --port 5174 --strictPort",
    url: "http://127.0.0.1:5174",
    reuseExistingServer: false,
    env: { DATA_DIR: "e2e/fixtures/data" },
    timeout: 60_000,
  },
});
