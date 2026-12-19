import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "@playwright/test";
import { workspaceRoot } from "./core.mjs";

const root = resolve(workspaceRoot, "artifacts/qa/mobile-v2-phase2/phase5-6");
const images = [
  "01-school-select-light-en",
  "02-login-light-en",
  "04-admin-dashboard-light-en",
  "06-admin-approvals-light-en",
  "09-student-dashboard-light-en",
  "10-parent-dashboard-light-en",
  "10b-parent-academics-light-en",
  "10c-parent-updates-light-en",
  "11-teacher-dashboard-light-en",
  "11b-teacher-attendance-light-en",
  "12-employee-dashboard-light-en",
  "17-principal-dashboard-light-en",
  "19-leadership-finance-light-en",
  "20-workforce-dark-hi",
  "21-reception-light-en",
];
await mkdir(resolve(root, "png"), { recursive: true });
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
  });
  await page.route(/^https?:/, (route) => route.abort());
  for (const screen of images) {
    const source = pathToFileURL(resolve(root, "html", screen + ".html"));
    await page.goto(source.href);
    await page.screenshot({ path: resolve(root, "png", screen + ".png"), fullPage: true });
    console.log(screen);
  }
} finally {
  await browser.close();
}
