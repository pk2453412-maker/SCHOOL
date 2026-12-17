import assert from "node:assert/strict";
import { ensureLoggedInAsExecA, loadSalesDemoCredentials, loginAsSalesExecutive, type CdpPage } from "./cdp-harness";

export async function runAnalyticsSpec(page: CdpPage): Promise<void> {
  const creds = loadSalesDemoCredentials();
  await ensureLoggedInAsExecA(page);
  await page.goto("/admin/sales/analytics");
  await page.waitForText("Assigned Executive Only");
  await page.screenshot("10-sales-analytics.png");

  const aRes = await page.apiJson<{
    scope: string;
    summary: { assignedLeads: number; conversionRatePct: number; followUpCompletionRatePct: number };
  }>("/api/v1/platform/sales/analytics?preset=30d");
  assert.equal(aRes.status, 200);
  assert.equal(aRes.json?.data?.scope, "ASSIGNED_EXECUTIVE");
  const execALeads = aRes.json!.data!.summary.assignedLeads;
  assert.ok(execALeads >= 20, `Expected >=20 recent leads for Exec A, got ${execALeads}`);

  // Also test 7d filter & custom invalid range returns 400
  const sevenDay = await page.apiJson("/api/v1/platform/sales/analytics?preset=7d");
  assert.equal(sevenDay.status, 200);

  const invalidCustom = await page.apiJson(
    "/api/v1/platform/sales/analytics?preset=custom&dateFrom=2026-12-20&dateTo=2026-12-01",
  );
  assert.equal(invalidCustom.status, 400);

  // Confirm Executive B gets separate scoped totals
  await loginAsSalesExecutive(page, creds.execBEmail, creds.execBPassword);
  const bRes = await page.apiJson<{
    scope: string;
    summary: { assignedLeads: number };
  }>("/api/v1/platform/sales/analytics?preset=30d");
  assert.equal(bRes.status, 200);
  assert.equal(bRes.json?.data?.scope, "ASSIGNED_EXECUTIVE");
  assert.notEqual(bRes.json?.data?.summary.assignedLeads, execALeads);

  page.assertZeroUnexpectedErrors("analytics.spec.ts");
}
