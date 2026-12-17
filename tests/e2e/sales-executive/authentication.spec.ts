import assert from "node:assert/strict";
import { loadSalesDemoCredentials, loginAsSalesExecutive, type CdpPage } from "./cdp-harness";

export async function runAuthenticationSpec(page: CdpPage): Promise<void> {
  const creds = loadSalesDemoCredentials();

  // Real browser login as Executive A
  await loginAsSalesExecutive(page, creds.execAEmail, creds.execAPassword);

  const landedUrl = await page.getUrl();
  assert.ok(
    landedUrl.includes("/admin/sales"),
    `Expected Sales Executive login redirect to /admin/sales, got ${landedUrl}`,
  );

  // Verify session persists across full reload
  await page.goto("/admin/sales/leads");
  await page.waitForText("ARC-DEMO-L");

  // Verify profile reflects SALES_EXECUTIVE identity
  await page.goto("/admin/profile");
  await page.waitForText(creds.execAEmail);

  // Verify logout clears session and blocks /admin/sales after redirect/access check
  await page.clickButtonText("Logout");
  await page.waitForUrlIncludes("/login");

  const unauthRes = await page.apiJson("/api/v1/platform/sales/dashboard");
  assert.equal(unauthRes.status, 401, "Expected 401 after logout");

  page.assertZeroUnexpectedErrors("authentication.spec.ts");
}
