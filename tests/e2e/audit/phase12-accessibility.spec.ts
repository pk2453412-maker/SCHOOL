import fs from "node:fs";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { assertSafeQaOrigin, getAuditEnvMap, getCachedRoleContext } from "./workflow-helpers";

const repoRoot = path.resolve(__dirname, "../../..");
const envMap = getAuditEnvMap();

interface AxeRouteReport {
  surface: "public" | "portal" | "self-service" | "partner" | "admin";
  route: string;
  httpStatus: number;
  violationsCount: number;
  criticalOrSeriousCount: number;
  keyboardTabMovedFocus: boolean;
  hasMainLandmark: boolean;
  h1Count: number;
  imagesMissingAlt: number;
  inputsMissingLabel: number;
  violations: Array<{ id: string; impact: string | null; help: string; nodesCount: number }>;
}

const axeReports: AxeRouteReport[] = [];

test.beforeAll(({ }, testInfo) => {
  assertSafeQaOrigin(testInfo.project.use.baseURL);
});

test.afterAll(() => {
  const out = path.resolve(repoRoot, "qa-reports/accessibility/axe-audit-results.json");
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, JSON.stringify({ generatedAt: new Date().toISOString(), routes: axeReports }, null, 2));
});

async function runAxeOnPage(
  page: import("@playwright/test").Page,
  surface: AxeRouteReport["surface"],
  route: string,
) {
  const res = await page.goto(route, { waitUntil: "domcontentloaded", timeout: 45_000 });
  await page.waitForLoadState("networkidle").catch(() => undefined);
  await page.waitForTimeout(400);

  const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();

  // Keyboard Tab focus check
  await page.keyboard.press("Tab").catch(() => undefined);
  const keyboardTabMovedFocus = await page.evaluate(() => {
    const active = document.activeElement;
    return Boolean(active && active !== document.body && active !== document.documentElement);
  });

  const domChecks = await page.evaluate(() => {
    const hasMainLandmark = Boolean(document.querySelector("main, [role='main']"));
    const h1Count = document.querySelectorAll("h1").length;
    const imagesMissingAlt = Array.from(document.querySelectorAll("img")).filter((i) => !i.hasAttribute("alt")).length;
    const inputsMissingLabel = Array.from(document.querySelectorAll("input, select, textarea")).filter((el) => {
      const inp = el as HTMLInputElement;
      if (inp.type === "hidden" || inp.disabled) return false;
      const aria = inp.getAttribute("aria-label") || inp.getAttribute("aria-labelledby") || inp.getAttribute("title");
      const id = inp.id;
      const linkedLabel = id ? document.querySelector(`label[for="${CSS.escape(id)}"]`) : null;
      const wrappedLabel = inp.closest("label");
      return !(aria || linkedLabel || wrappedLabel);
    }).length;
    return { hasMainLandmark, h1Count, imagesMissingAlt, inputsMissingLabel };
  });

  axeReports.push({
    surface,
    route,
    httpStatus: res?.status() ?? 0,
    violationsCount: axe.violations.length,
    criticalOrSeriousCount: axe.violations.filter((v) => v.impact === "critical" || v.impact === "serious").length,
    keyboardTabMovedFocus,
    ...domChecks,
    violations: axe.violations.map((v) => ({
      id: v.id,
      impact: v.impact ?? null,
      help: v.help,
      nodesCount: v.nodes.length,
    })),
  });
}

test.describe("Phase 12 — WCAG Accessibility Audit via axe-core", () => {
  test("Public website + Auth + School + Self-Service + Admin + Partner axe-core sweep", async ({ browser }, testInfo) => {
    test.setTimeout(360_000);
    test.skip(testInfo.project.name !== "chromium", "axe-core audit runs on Chromium");
    const baseURL = testInfo.project.use.baseURL || "http://127.0.0.1:3001";

    const pubCtx = await browser.newContext({ viewport: { width: 1366, height: 768 } });
    try {
      const p = await pubCtx.newPage();
      for (const r of ["/", "/features", "/pricing", "/contact", "/login"]) {
        await runAxeOnPage(p, "public", r);
      }
      await p.close();
    } finally {
      await pubCtx.close();
    }

    const schCtx = await getCachedRoleContext(browser, baseURL, "SCHOOL_OWNER", envMap);
    try {
      const p = await schCtx.newPage();
      for (const r of ["/portal/dashboard", "/portal/students", "/portal/finance", "/portal/examinations"]) {
        await runAxeOnPage(p, "portal", r);
      }
      await p.close();
    } finally {
      await schCtx.close();
    }

    const stuCtx = await getCachedRoleContext(browser, baseURL, "STUDENT", envMap);
    try {
      const p = await stuCtx.newPage();
      for (const r of ["/portal/student", "/portal/student/attendance"]) {
        await runAxeOnPage(p, "self-service", r);
      }
      await p.close();
    } finally {
      await stuCtx.close();
    }

    const supCtx = await getCachedRoleContext(browser, baseURL, "SUPER_ADMIN", envMap);
    try {
      const p = await supCtx.newPage();
      await runAxeOnPage(p, "admin", "/admin");
      await p.close();
    } finally {
      await supCtx.close();
    }

    const parCtx = await getCachedRoleContext(browser, baseURL, "SALES_EXECUTIVE", envMap);
    try {
      const p = await parCtx.newPage();
      await runAxeOnPage(p, "partner", "/partner");
      await p.close();
    } finally {
      await parCtx.close();
    }

    expect(axeReports.length).toBeGreaterThanOrEqual(10);
  });
});
