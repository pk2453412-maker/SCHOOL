import { defineConfig } from "@playwright/test";

const runId = process.env.QA_RUN_ID ?? "local";

export default defineConfig({
  testDir: "./tests/e2e/qa",
  testMatch: "**/foundation.spec.ts",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 15_000,
  outputDir: "artifacts/qa/runs/" + runId + "/self-check-results",
  reporter: [
    ["list"],
    ["json", { outputFile: "artifacts/qa/runs/" + runId + "/self-check-results.json" }],
    ["html", { outputFolder: "artifacts/qa/runs/" + runId + "/self-check-report", open: "never" }],
  ],
  use: {
    browserName: "chromium",
    ...(process.env.QA_BROWSER_CHANNEL === "chrome" ? { channel: "chrome" as const } : {}),
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
    video: "retain-on-failure",
  },
});
