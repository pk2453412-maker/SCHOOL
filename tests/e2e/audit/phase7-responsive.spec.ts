import fs from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { assertSafeQaOrigin, getAuditEnvMap, getCachedRoleContext, saveAuditScreenshot } from "./workflow-helpers";

const repoRoot = path.resolve(__dirname, "../../..");
const envMap = getAuditEnvMap();

const VIEWPORTS: Array<{ name: string; width: number; height: number }> = [
  { name: "320x568", width: 320, height: 568 },
  { name: "360x800", width: 360, height: 800 },
  { name: "375x812", width: 375, height: 812 },
  { name: "390x844", width: 390, height: 844 },
  { name: "414x896", width: 414, height: 896 },
  { name: "768x1024", width: 768, height: 1024 },
  { name: "1024x768", width: 1024, height: 768 },
  { name: "1280x720", width: 1280, height: 720 },
  { name: "1366x768", width: 1366, height: 768 },
  { name: "1440x900", width: 1440, height: 900 },
  { name: "1920x1080", width: 1920, height: 1080 },
];

const PUBLIC_PAGES = ["/", "/features", "/pricing", "/login"];
const AUTH_PAGES = ["/portal/dashboard", "/portal/students", "/portal/finance", "/portal/examinations"];

interface VisualCheckResult {
  browser: string;
  viewport: string;
  route: string;
  httpStatus: number;
  horizontalOverflowPx: number;
  brokenImagesCount: number;
  clippedTextsCount: number;
  overlappingButtonsCount: number;
  smallTouchTargetsCount: number;
  defects: string[];
  screenshot?: string;
}

const results: VisualCheckResult[] = [];

test.beforeAll(({ }, testInfo) => {
  assertSafeQaOrigin(testInfo.project.use.baseURL);
});

test.afterAll(({ }, testInfo) => {
  const out = path.resolve(repoRoot, `qa-reports/playwright/phase7-responsive-${testInfo.project.name}.json`);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  let prev: VisualCheckResult[] = [];
  if (fs.existsSync(out)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(out, "utf8")) as { results?: VisualCheckResult[] };
      prev = parsed.results ?? [];
    } catch {
      prev = [];
    }
  }
  const byKey = new Map<string, VisualCheckResult>();
  for (const item of [...prev, ...results]) {
    byKey.set(`${item.browser}|${item.viewport}|${item.route}`, item);
  }
  fs.writeFileSync(out, JSON.stringify({ browser: testInfo.project.name, generatedAt: new Date().toISOString(), results: [...byKey.values()] }, null, 2));
});

async function safeGoto(page: import("@playwright/test").Page, route: string) {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      return await page.goto(route, { waitUntil: "domcontentloaded", timeout: 45_000 });
    } catch (e) {
      if (attempt === 1) throw e;
      await page.waitForTimeout(500);
    }
  }
  return null;
}

async function inspectResponsiveLayout(page: import("@playwright/test").Page) {
  return page.evaluate(() => {
    const doc = document.documentElement;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const horizontalOverflowPx = Math.max(0, Math.round(doc.scrollWidth - vw));

    const brokenImages: string[] = [];
    for (const img of Array.from(document.querySelectorAll("img"))) {
      const style = window.getComputedStyle(img);
      if (style.display !== "none" && img.complete && img.naturalWidth === 0) {
        brokenImages.push(img.getAttribute("src") || img.getAttribute("alt") || "img");
      }
    }

    let clippedTextsCount = 0;
    for (const el of Array.from(document.querySelectorAll("h1, h2, h3, button, a, td, th, label"))) {
      const s = window.getComputedStyle(el);
      if (s.overflowX === "hidden" && s.textOverflow !== "ellipsis" && el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 4) {
        clippedTextsCount++;
      }
    }

    // Detect interactive button overlap in visible viewport
    const clickable = Array.from(document.querySelectorAll("button, a[href]"))
      .map((el) => {
        const s = window.getComputedStyle(el);
        const r = el.getBoundingClientRect();
        return { el, s, r };
      })
      .filter(({ s, r }) => s.visibility !== "hidden" && s.display !== "none" && r.width > 4 && r.height > 4 && r.top >= 0 && r.bottom <= vh && r.right <= vw + 20);

    let overlappingButtonsCount = 0;
    for (let i = 0; i < Math.min(clickable.length, 40); i++) {
      for (let j = i + 1; j < Math.min(clickable.length, 40); j++) {
        const a = clickable[i].r;
        const b = clickable[j].r;
        if (clickable[i].el.contains(clickable[j].el) || clickable[j].el.contains(clickable[i].el)) continue;
        const overlapX = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left));
        const overlapY = Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
        if (overlapX > 6 && overlapY > 6) {
          overlappingButtonsCount++;
        }
      }
    }

    // Mobile small touch targets (<24x24px)
    let smallTouchTargetsCount = 0;
    if (vw <= 480) {
      for (const c of clickable) {
        if (c.r.height < 24 && c.r.width < 44 && (c.el.textContent?.trim().length ?? 0) > 0) {
          smallTouchTargetsCount++;
        }
      }
    }

    return {
      horizontalOverflowPx,
      brokenImagesCount: brokenImages.length,
      clippedTextsCount,
      overlappingButtonsCount,
      smallTouchTargetsCount,
    };
  });
}

test.describe("Phase 7 — Responsive & Cross-Browser Visual Audit", () => {
  test("Public website + Login responsive sweep across 11 viewports", async ({ browser }, testInfo) => {
    test.setTimeout(600_000);
    const projectName = testInfo.project.name;
    const context = await browser.newContext();
    const page = await context.newPage();

    try {
      for (const vp of VIEWPORTS) {
        await page.setViewportSize({ width: vp.width, height: vp.height });
        for (const route of PUBLIC_PAGES) {
          const res = await safeGoto(page, route);
          await page.waitForLoadState("networkidle").catch(() => undefined);
          await page.waitForTimeout(250);
          const metrics = await inspectResponsiveLayout(page);
          const defects: string[] = [];
          if (metrics.horizontalOverflowPx > 4) defects.push(`Horizontal overflow: ${metrics.horizontalOverflowPx}px`);
          if (metrics.brokenImagesCount > 0) defects.push(`Broken images: ${metrics.brokenImagesCount}`);
          if (metrics.overlappingButtonsCount > 0) defects.push(`Overlapping controls: ${metrics.overlappingButtonsCount}`);
          if (metrics.clippedTextsCount > 5) defects.push(`Excessive text clipping: ${metrics.clippedTextsCount}`);

          let screenshot: string | undefined;
          if (defects.length > 0 || vp.name === "320x568" || vp.name === "768x1024" || vp.name === "1366x768") {
            const slug = route === "/" ? "home" : route.replace(/[^a-z0-9]+/gi, "-");
            screenshot = await saveAuditScreenshot(page, `responsive/${projectName}-${vp.name}-pub-${slug}.png`);
          }
          results.push({
            browser: projectName,
            viewport: vp.name,
            route,
            httpStatus: res?.status() ?? 0,
            ...metrics,
            defects,
            screenshot,
          });
        }
      }
      expect(results.length).toBeGreaterThan(0);
    } finally {
      await context.close();
    }
  });

  test("Authenticated ERP portals responsive sweep across 11 viewports", async ({ browser }, testInfo) => {
    test.setTimeout(600_000);
    const projectName = testInfo.project.name;
    const baseURL = testInfo.project.use.baseURL || "http://127.0.0.1:3001";
    const ctx = await getCachedRoleContext(browser, baseURL, "SCHOOL_OWNER", envMap);
    const page = await ctx.newPage();

    try {
      for (const vp of VIEWPORTS) {
        await page.setViewportSize({ width: vp.width, height: vp.height });
        for (const route of AUTH_PAGES) {
          const res = await safeGoto(page, route);
          await page.waitForLoadState("networkidle").catch(() => undefined);
          await page.waitForTimeout(250);
          const metrics = await inspectResponsiveLayout(page);
          const defects: string[] = [];
          if (metrics.horizontalOverflowPx > 4) defects.push(`Horizontal overflow: ${metrics.horizontalOverflowPx}px`);
          if (metrics.brokenImagesCount > 0) defects.push(`Broken images: ${metrics.brokenImagesCount}`);
          if (metrics.overlappingButtonsCount > 0) defects.push(`Overlapping controls: ${metrics.overlappingButtonsCount}`);

          let screenshot: string | undefined;
          if (defects.length > 0 || vp.name === "320x568" || vp.name === "768x1024" || vp.name === "1440x900") {
            const slug = route.replace(/[^a-z0-9]+/gi, "-");
            screenshot = await saveAuditScreenshot(page, `responsive/${projectName}-${vp.name}-auth-${slug}.png`);
          }
          results.push({
            browser: projectName,
            viewport: vp.name,
            route,
            httpStatus: res?.status() ?? 0,
            ...metrics,
            defects,
            screenshot,
          });
        }
      }
      expect(results.length).toBeGreaterThan(0);
    } finally {
      await ctx.close();
    }
  });
});
