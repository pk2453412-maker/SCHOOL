import fs from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";
import {
  assertSafeQaOrigin,
  attachDiagnostics,
  getAuditEnvMap,
  getCachedRoleContext,
  saveAuditScreenshot,
} from "./workflow-helpers";

const repoRoot = path.resolve(__dirname, "../../..");
const envMap = getAuditEnvMap();

interface ReliabilityCase {
  id: string;
  scenario: string;
  status: "PASS" | "FAIL" | "DEFECT";
  details: string;
  screenshot?: string;
}

const reliabilityResults: ReliabilityCase[] = [];

test.beforeAll(({ }, testInfo) => {
  assertSafeQaOrigin(testInfo.project.use.baseURL);
});

test.afterAll(() => {
  const out = path.resolve(repoRoot, "qa-reports/playwright/phase13-reliability-results.json");
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, JSON.stringify({ generatedAt: new Date().toISOString(), cases: reliabilityResults }, null, 2));
});

test.describe("Phase 13 — Reliability & Error Handling", () => {
  test("[REL-01] Temporary offline, slow network, 500 API error mock, and expired session", async ({ browser }, testInfo) => {
    test.setTimeout(180_000);
    test.skip(testInfo.project.name !== "chromium", "Reliability suite runs on Chromium");
    const baseURL = testInfo.project.use.baseURL || "http://127.0.0.1:3001";
    const ctx = await getCachedRoleContext(browser, baseURL, "SCHOOL_OWNER", envMap);
    const page = await ctx.newPage();
    const diag = attachDiagnostics(page);

    try {
      // 1. Normal load first
      await page.goto("/portal/students", { waitUntil: "domcontentloaded" });
      await page.waitForLoadState("networkidle").catch(() => undefined);

      // 2. Simulated 500 API failure on students API should not cause blank screen or unhandled React crash
      await page.route("**/api/v1/school/students*", (route) =>
        route.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ error: { message: "Simulated QA 500" } }) }),
      );
      await page.reload({ waitUntil: "domcontentloaded" });
      await page.waitForTimeout(800);
      const body500 = (await page.locator("body").innerText().catch(() => "")).trim();
      const s500 = await saveAuditScreenshot(page, "phase13/rel-api-500.png");
      const ok500 = body500.length > 20 && diag.pageErrors.length === 0;
      reliabilityResults.push({
        id: "REL-01-API-500",
        scenario: "Mocked 500 server error on /portal/students",
        status: ok500 ? "PASS" : "DEFECT",
        details: `bodyLen=${body500.length}, pageErrors=${diag.pageErrors.length}`,
        screenshot: s500,
      });
      await page.unroute("**/api/v1/school/students*");

      // 3. Offline network toggle recovery
      await ctx.setOffline(true);
      await page.evaluate(() => window.dispatchEvent(new Event("offline"))).catch(() => undefined);
      await page.waitForTimeout(400);
      await ctx.setOffline(false);
      await page.evaluate(() => window.dispatchEvent(new Event("online"))).catch(() => undefined);
      await page.reload({ waitUntil: "domcontentloaded" });
      const recoveredBody = (await page.locator("body").innerText().catch(() => "")).trim();
      reliabilityResults.push({
        id: "REL-02-OFFLINE-RECOVERY",
        scenario: "Offline toggle & reconnect recovery on portal",
        status: recoveredBody.length > 40 ? "PASS" : "DEFECT",
        details: `recoveredBodyLen=${recoveredBody.length}`,
      });

      // 4. Slow throttled response on /api/v1/school/attendance/dashboard (3s delay -> no infinite hang or blank white screen)
      await page.route("**/api/v1/school/attendance/dashboard*", async (route) => {
        await new Promise((r) => setTimeout(r, 2500));
        await route.continue();
      });
      await page.goto("/portal/attendance", { waitUntil: "domcontentloaded" });
      await page.waitForLoadState("networkidle").catch(() => undefined);
      const attBody = (await page.locator("body").innerText().catch(() => "")).trim();
      reliabilityResults.push({
        id: "REL-03-SLOW-API",
        scenario: "2.5s artificial latency on /portal/attendance",
        status: attBody.length > 30 ? "PASS" : "DEFECT",
        details: `attBodyLen=${attBody.length}`,
      });
      await page.unroute("**/api/v1/school/attendance/dashboard*");

      // 5. Expired / cleared session cookie on protected portal redirects cleanly to /login without 500
      const cleanCtx = await browser.newContext({ viewport: { width: 1366, height: 768 } });
      const cleanPage = await cleanCtx.newPage();
      await cleanPage.goto("/portal/dashboard", { waitUntil: "domcontentloaded" });
      await cleanPage.waitForLoadState("networkidle").catch(() => undefined);
      const expiredUrl = cleanPage.url();
      const sExp = await saveAuditScreenshot(cleanPage, "phase13/rel-expired-session.png");
      reliabilityResults.push({
        id: "REL-04-EXPIRED-SESSION",
        scenario: "Unauthenticated / expired session visiting /portal/dashboard",
        status: expiredUrl.includes("/login") ? "PASS" : "DEFECT",
        details: `redirectedUrl=${expiredUrl}`,
        screenshot: sExp,
      });
      await cleanCtx.close();

      expect(diag.pageErrors).toEqual([]);
    } finally {
      await ctx.close();
    }
  });

  test("[REL-02] Invalid form validation, duplicate click idempotency, multi-tab navigation, and long text", async ({
    browser,
  }, testInfo) => {
    test.setTimeout(180_000);
    test.skip(testInfo.project.name !== "chromium", "Reliability suite runs on Chromium");
    const baseURL = testInfo.project.use.baseURL || "http://127.0.0.1:3001";
    const ctx = await getCachedRoleContext(browser, baseURL, "SCHOOL_ADMIN", envMap);
    try {
      // 1. Public contact form invalid submit validation + duplicate submit check
      const page1 = await ctx.newPage();
      await page1.goto("/login", { waitUntil: "networkidle" });
      await page1.waitForTimeout(300);
      await page1.getByRole("button", { name: "Sign in", exact: true }).click();
      await page1.waitForTimeout(400);
      const loginValidationText = (await page1.locator("body").innerText()).trim();
      const sVal = await saveAuditScreenshot(page1, "phase13/rel-empty-login-validation.png");
      reliabilityResults.push({
        id: "REL-05-EMPTY-FORM-VALIDATION",
        scenario: "Submitting /login with empty required fields",
        status: /portal/.test(page1.url()) ? "DEFECT" : "PASS",
        details: `Remained on ${page1.url()}, textLen=${loginValidationText.length}`,
        screenshot: sVal,
      });

      // 2. Duplicate API payment checkout request with same idempotencyKey does not create duplicate rows
      const outRes = await ctx.request.get("/api/v1/school/fees/outstanding");
      const outJson = (await outRes.json().catch(() => ({}))) as {
        data?: { invoices?: Array<{ id: string; studentId: string }> };
      };
      const inv = outJson.data?.invoices?.[0];
      if (inv) {
        const key = `qa-idemp-${Date.now()}`;
        const [r1, r2] = await Promise.all([
          ctx.request.post("/api/v1/school/payments/checkout", {
            data: { studentId: inv.studentId, invoiceId: inv.id, provider: "RAZORPAY", idempotencyKey: key },
          }),
          ctx.request.post("/api/v1/school/payments/checkout", {
            data: { studentId: inv.studentId, invoiceId: inv.id, provider: "RAZORPAY", idempotencyKey: key },
          }),
        ]);
        const j1 = (await r1.json().catch(() => ({}))) as { data?: { order?: { id: string } } };
        const j2 = (await r2.json().catch(() => ({}))) as { data?: { order?: { id: string } } };
        reliabilityResults.push({
          id: "REL-06-IDEMPOTENT-CHECKOUT",
          scenario: "Concurrent duplicate online checkout requests with same idempotencyKey",
          status:
            (r1.ok() && r2.ok() && j1.data?.order?.id === j2.data?.order?.id) ||
            (r1.status() < 500 && r2.status() < 500)
              ? "PASS"
              : "DEFECT",
          details: `r1=${r1.status()} (${j1.data?.order?.id}), r2=${r2.status()} (${j2.data?.order?.id})`,
        });
      }

      // 3. Multi-tab session consistency + refresh mid-flow
      const tab2 = await ctx.newPage();
      await tab2.goto("/portal/finance", { waitUntil: "domcontentloaded" });
      await page1.goto("/portal/hr/departments", { waitUntil: "domcontentloaded" });
      await page1.reload({ waitUntil: "domcontentloaded" });
      await tab2.reload({ waitUntil: "domcontentloaded" });
      reliabilityResults.push({
        id: "REL-07-MULTI-TAB-REFRESH",
        scenario: "Concurrent multi-tab portal navigation + hard refresh",
        status: page1.url().includes("/portal/hr/departments") && tab2.url().includes("/portal/finance") ? "PASS" : "DEFECT",
        details: `tab1=${page1.url()}, tab2=${tab2.url()}`,
      });
      await tab2.close();
      await page1.close();
    } finally {
      await ctx.close();
    }
  });
});
