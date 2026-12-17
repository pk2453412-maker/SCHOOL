import { defineConfig } from "@playwright/test";

const workerLimit = Number.parseInt(process.env.QA_MAX_WORKERS ?? "1", 10);
const retries = Number.parseInt(process.env.QA_PLAYWRIGHT_RETRIES ?? "0", 10);
const channel = process.env.QA_BROWSER_CHANNEL === "chrome" ? "chrome" : undefined;
const runId = process.env.QA_RUN_ID ?? "local";
const startWebServer = process.env.QA_START_WEB_SERVER === "1";

export default defineConfig({
  testDir: "./tests/e2e/qa",
  testMatch: "**/*.spec.ts",
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: Number.isFinite(retries) && retries >= 0 ? retries : 0,
  workers: Number.isFinite(workerLimit) && workerLimit > 0 ? Math.min(workerLimit, 4) : 1,
  timeout: 30_000,
  expect: { timeout: 5_000 },
  outputDir: "artifacts/qa/runs/" + runId + "/test-results",
  reporter: [
    ["list"],
    ["json", { outputFile: "artifacts/qa/runs/" + runId + "/playwright-results.json" }],
    ["html", { outputFolder: "artifacts/qa/runs/" + runId + "/playwright-report", open: "never" }],
  ],
  use: {
    baseURL: process.env.QA_APP_ORIGIN,
    browserName: "chromium",
    ...(channel ? { channel } : {}),
    actionTimeout: 10_000,
    navigationTimeout: 20_000,
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
    video: "retain-on-failure",
  },
  ...(startWebServer
    ? {
        webServer: {
          command: '"' + process.execPath + '" scripts/qa/start-web.mjs',
          url: process.env.QA_APP_ORIGIN,
          reuseExistingServer: false,
          timeout: 120_000,
          stdout: "pipe" as const,
          stderr: "pipe" as const,
        },
      }
    : {}),
});
