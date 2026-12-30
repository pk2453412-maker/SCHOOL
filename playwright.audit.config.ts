import { defineConfig } from "@playwright/test";

const auditBaseUrl = process.env.QA_APP_ORIGIN || "http://127.0.0.1:3001";

export default defineConfig({
  testDir: "./tests/e2e/audit",
  testMatch: "**/*.spec.ts",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 120_000,
  expect: { timeout: 10_000 },
  outputDir: "qa-reports/playwright/artifacts",
  reporter: [
    ["list"],
    ["json", { outputFile: "qa-reports/playwright/results.json" }],
    ["html", { outputFolder: "qa-reports/playwright/html-report", open: "never" }],
  ],
  use: {
    baseURL: auditBaseUrl,
    actionTimeout: 15_000,
    navigationTimeout: 30_000,
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
    video: "retain-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: {
        browserName: "chromium",
        ...(process.env.QA_BROWSER_CHANNEL === "chrome" ? { channel: "chrome" as const } : {}),
      },
    },
    {
      name: "firefox",
      use: { browserName: "firefox" },
    },
    {
      name: "webkit",
      use: { browserName: "webkit" },
    },
  ],
});
