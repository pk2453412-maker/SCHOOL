import assert from "node:assert/strict";
import { createHmac, randomBytes } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium } from "@playwright/test";
import {
  readQaConfigFiles,
  validateQaEnvironment,
  verifyPostgresIsolation,
  workspaceRoot,
} from "./core.mjs";

const env = { ...process.env, ...(await readQaConfigFiles(workspaceRoot)) };
const validation = validateQaEnvironment(env, {
  requireDatabase: true,
  requireApplication: true,
  requireStorage: true,
});
assert(validation.safe, validation.errors.join(" "));
const isolation = await verifyPostgresIsolation(env);
assert(isolation.safe, isolation.errors?.join(" "));

const origin = new URL(process.env.QA_BASE_URL || env.QA_APP_ORIGIN).origin;
const challenge = randomBytes(32).toString("hex");
const ready = await fetch(`${origin}/api/qa/mobile-ready?challenge=${challenge}`, {
  redirect: "error",
});
assert(ready.ok, "QA server readiness probe failed");
assert.equal(
  (await ready.json()).proof,
  createHmac("sha256", env.QA_AUTH_SECRET)
    .update(`mobile-qa:${challenge}`)
    .digest("hex"),
);

process.loadEnvFile(resolve(workspaceRoot, ".env.test.mobile-accounts"));
const identifier = process.env.SUNRISE_TEACHER_EMAIL;
const password = process.env.SUNRISE_TEACHER_PASSWORD;
const schoolCode = process.env.SUNRISE_TEACHER_CODE;
assert(identifier?.endsWith("@sunrise-demo.local") && password && schoolCode === "SPS-DEMO-001");

const evidenceDir = resolve(workspaceRoot, "artifacts/qa/teacher-portal-phase1");
await mkdir(evidenceDir, { recursive: true });

const routes = [
  ["dashboard", "/portal/teacher"],
  ["classes", "/portal/teacher/classes"],
  ["schedule", "/portal/teacher/schedule"],
  ["attendance", "/portal/teacher/attendance"],
  ["students", "/portal/teacher/students"],
  ["tasks", "/portal/teacher/tasks"],
  ["homework", "/portal/teacher/homework"],
  ["lesson-plans", "/portal/teacher/lesson-plans"],
  ["examinations", "/portal/teacher/examinations"],
  ["marks", "/portal/teacher/marks"],
  ["analytics", "/portal/teacher/analytics"],
  ["class-teacher", "/portal/teacher/class-teacher"],
  ["announcements", "/portal/teacher/announcements"],
  ["messages", "/portal/teacher/messages"],
  ["meetings", "/portal/teacher/meetings"],
  ["search", "/portal/teacher/search"],
  ["employee-hub", "/portal/employee"],
  ["profile", "/portal/employee/profile"],
  ["settings", "/portal/account/preferences"],
];

const results = {
  testedAt: new Date().toISOString(),
  origin,
  redirectCheck: null,
  adminLeakCheck: null,
  themeTokens: null,
  desktopRoutes: [],
  responsiveChecks: [],
  errors: [],
};

const browser = await chromium.launch({ channel: "msedge", headless: true });
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const auth = await context.request.post(`${origin}/api/auth/login`, {
    data: { identifier, password, schoolCode, context: "school", deviceType: "WEB" },
    timeout: 180_000,
    maxRedirects: 0,
  });
  assert.equal(auth.status(), 200, `Teacher QA sign-in failed with ${auth.status()}`);

  const page = await context.newPage();
  let apiErrors = [];
  let apiCalls = {};
  let consoleErrors = [];
  page.on("response", (res) => {
    const pathname = new URL(res.url()).pathname;
    if (pathname.startsWith("/api/")) {
      apiCalls[pathname] = (apiCalls[pathname] ?? 0) + 1;
    }
    if (pathname.startsWith("/api/") && res.status() >= 400 && !pathname.includes("devices/register")) {
      apiErrors.push({ path: pathname, status: res.status() });
    }
  });
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text().slice(0, 200));
  });

  // 1. Verify /portal redirects to /portal/teacher
  await page.goto(`${origin}/portal`, { waitUntil: "domcontentloaded", timeout: 180_000 });
  await page.waitForLoadState("networkidle", { timeout: 120_000 }).catch(() => {});
  const landedPath = new URL(page.url()).pathname;
  results.redirectCheck = { from: "/portal", landedPath, passed: landedPath === "/portal/teacher" };

  // 2. Verify zero admin navigation leakage on Teacher sidebar
  const sidebarText = await page.locator("aside").first().innerText().catch(() => "");
  const forbiddenLabels = [
    "Manage Academic Sessions",
    "School Configuration",
    "School Setup",
    "Business Services",
    "Platform Billing",
    "Subscription",
  ];
  const leaked = forbiddenLabels.filter((lbl) => sidebarText.toLowerCase().includes(lbl.toLowerCase()));
  results.adminLeakCheck = { leaked, passed: leaked.length === 0, hasTeacherShell: sidebarText.includes("Teacher Workspace") };

  // 3. Sweep all routes at Desktop 1440x900
  for (const [name, path] of routes) {
    apiErrors = [];
    apiCalls = {};
    consoleErrors = [];
    try {
      const response = await page.goto(`${origin}${path}`, {
        waitUntil: "domcontentloaded",
        timeout: 180_000,
      });
      const status = response?.status() ?? 0;
      const finalPath = new URL(page.url()).pathname;
      await page.locator("h1").first().waitFor({ timeout: 45_000 }).catch(() => {});
      await page.waitForLoadState("networkidle", { timeout: 60_000 }).catch(() => {});
      await page
        .locator('[role="status"][aria-busy="true"], .animate-pulse')
        .first()
        .waitFor({ state: "hidden", timeout: 20_000 })
        .catch(() => {});

      const metrics = await page.evaluate(() => {
        const controls = Array.from(
          document.querySelectorAll("button, input:not([type=hidden]), select, textarea"),
        ).filter((el) => el.getClientRects().length > 0);
        const unnamed = controls.filter(
          (el) =>
            !(
              el.getAttribute("aria-label") ||
              el.getAttribute("aria-labelledby") ||
              el.getAttribute("title") ||
              el.labels?.length ||
              el.getAttribute("placeholder") ||
              el.textContent?.trim()
            ),
        );
        return {
          title: document.querySelector("h1")?.textContent?.trim() ?? "",
          innerWidth: window.innerWidth,
          scrollWidth: document.documentElement.scrollWidth,
          overflowPx: Math.max(0, document.documentElement.scrollWidth - window.innerWidth),
          controls: controls.length,
          unnamedControls: unnamed.length,
          hasTeacherTheme: Boolean(document.querySelector(".teacher-theme")),
        };
      });

      const screenshot = `desktop-${name}.png`;
      await page.screenshot({ path: resolve(evidenceDir, screenshot), fullPage: false });

      results.desktopRoutes.push({
        name,
        path,
        finalPath,
        status,
        ...metrics,
        apiErrors,
        maxRepeatApiCall: Math.max(0, ...Object.values(apiCalls)),
        consoleErrorsCount: consoleErrors.length,
        screenshot,
        ok:
          status === 200 &&
          finalPath === path &&
          metrics.overflowPx <= 1 &&
          apiErrors.length === 0 &&
          Math.max(0, ...Object.values(apiCalls)) <= 4,
      });
    } catch (err) {
      results.desktopRoutes.push({
        name,
        path,
        ok: false,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  // 4. Dashboard states: collapsed sidebar, dark mode, Hindi toggle
  await page.goto(`${origin}/portal/teacher`, { waitUntil: "domcontentloaded", timeout: 180_000 });
  await page.waitForLoadState("networkidle", { timeout: 60_000 }).catch(() => {});
  const collapseBtn = page.getByRole("button", { name: /Collapse sidebar/i }).first();
  if (await collapseBtn.isVisible().catch(() => false)) {
    await collapseBtn.click();
    await page.waitForTimeout(300);
    await page.screenshot({ path: resolve(evidenceDir, "desktop-dashboard-collapsed.png") });
    const expandBtn = page.getByRole("button", { name: /Expand sidebar/i }).first();
    if (await expandBtn.isVisible().catch(() => false)) {
      await expandBtn.click();
      await page.waitForTimeout(300);
    }
  }

  // Dark mode
  await page.evaluate(() => document.documentElement.classList.add("dark"));
  await page.waitForTimeout(250);
  results.themeTokens = await page.evaluate(() => {
    const root = document.querySelector(".teacher-theme");
    const cs = root ? getComputedStyle(root) : getComputedStyle(document.documentElement);
    return {
      darkPrimary: cs.getPropertyValue("--primary").trim(),
      darkBg: cs.getPropertyValue("--background").trim(),
      darkCard: cs.getPropertyValue("--card").trim(),
    };
  });
  await page.screenshot({ path: resolve(evidenceDir, "desktop-dashboard-dark.png") });
  await page.evaluate(() => document.documentElement.classList.remove("dark"));
  await page.waitForTimeout(200);

  // Hindi mode via profile popover
  const profileBtn = page.getByRole("button", { name: /Open teacher profile menu/i }).first();
  if (await profileBtn.isVisible().catch(() => false)) {
    await profileBtn.click();
    await page.waitForTimeout(200);
    const langBtn = page.getByRole("button", { name: /Language/i }).first();
    if (await langBtn.isVisible().catch(() => false)) {
      await langBtn.click();
      await page.waitForTimeout(350);
      await page.keyboard.press("Escape");
      await page.waitForTimeout(250);
      await page.screenshot({ path: resolve(evidenceDir, "desktop-dashboard-hindi.png") });
      // Toggle back to English
      await profileBtn.click();
      await page.waitForTimeout(150);
      const langBtnHi = page.getByRole("button", { name: /भाषा|Language/i }).first();
      if (await langBtnHi.isVisible().catch(() => false)) {
        await langBtnHi.click();
        await page.keyboard.press("Escape");
      }
    }
  }

  // 5. Responsive checks: Tablet (768x1024), Mobile (390x844), Narrow Mobile (320x640)
  for (const vp of [
    { label: "tablet-768", width: 768, height: 1024, isMobile: false },
    { label: "mobile-390", width: 390, height: 844, isMobile: true },
    { label: "mobile-320", width: 320, height: 640, isMobile: true },
  ]) {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await page.goto(`${origin}/portal/teacher`, { waitUntil: "domcontentloaded", timeout: 180_000 });
    await page.waitForLoadState("networkidle", { timeout: 60_000 }).catch(() => {});
    await page.waitForTimeout(250);
    const overflow = await page.evaluate(() => ({
      innerWidth: window.innerWidth,
      scrollWidth: document.documentElement.scrollWidth,
      overflowPx: Math.max(0, document.documentElement.scrollWidth - window.innerWidth),
      hasBottomNav: Boolean(document.querySelector('nav[aria-label="Teacher quick navigation"]')),
    }));
    const screenshot = `${vp.label}-dashboard.png`;
    await page.screenshot({ path: resolve(evidenceDir, screenshot) });
    results.responsiveChecks.push({ ...vp, ...overflow, screenshot });

    if (vp.label === "mobile-390") {
      // Open mobile drawer screenshot
      const menuBtn = page.getByRole("button", { name: /Open teacher navigation menu/i }).first();
      if (await menuBtn.isVisible().catch(() => false)) {
        await menuBtn.click();
        await page.waitForTimeout(300);
        await page.screenshot({ path: resolve(evidenceDir, "mobile-390-drawer.png") });
        await page.keyboard.press("Escape");
      }
    }
  }
} catch (err) {
  results.errors.push(err instanceof Error ? err.message : String(err));
} finally {
  await browser.close();
}

await writeFile(resolve(evidenceDir, "qa-results.json"), JSON.stringify(results, null, 2));
const passedCount = results.desktopRoutes.filter((r) => r.ok).length;
console.log(
  JSON.stringify(
    {
      redirectCheck: results.redirectCheck,
      adminLeakCheck: results.adminLeakCheck,
      desktopPassed: `${passedCount}/${results.desktopRoutes.length}`,
      desktopFailures: results.desktopRoutes.filter((r) => !r.ok),
      responsiveChecks: results.responsiveChecks,
      errors: results.errors,
    },
    null,
    2,
  ),
);
