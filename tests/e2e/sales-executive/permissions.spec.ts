import assert from "node:assert/strict";
import { ensureLoggedInAsExecA, type CdpPage } from "./cdp-harness";

export async function runPermissionsSpec(page: CdpPage): Promise<void> {
  await ensureLoggedInAsExecA(page);

  // Restricted platform routes must render Access restricted (never leak admin tools/records)
  for (const forbiddenRoute of [
    "/admin/schools",
    "/admin/billing",
    "/admin/domains",
    "/admin/system",
    "/platform/roles",
    "/admin/mobile-apps",
  ]) {
    await page.goto(forbiddenRoute);
    await page.waitForText("Access restricted");
    if (forbiddenRoute === "/admin/billing") {
      await page.screenshot("12-unauthorized-access.png");
    }
  }

  // Restricted platform APIs must enforce server-side authorization
  const assignCheck = await page.apiJson("/api/v1/platform/sales/leads/00000000-0000-4000-8000-000000000001", {
    method: "PATCH",
    body: { assignedToUserId: "11111111-1111-4111-8111-111111111002" },
  });
  assert.ok([403, 404].includes(assignCheck.status), `Expected 403/404, got ${assignCheck.status}`);

  const schoolsApi = await page.apiJson("/api/v1/platform/schools");
  assert.ok([403, 404].includes(schoolsApi.status), `Expected restricted schools API, got ${schoolsApi.status}`);

  const billingApi = await page.apiJson("/api/v1/platform/billing/plans");
  assert.ok([403, 404].includes(billingApi.status), `Expected restricted billing API, got ${billingApi.status}`);

  page.assertZeroUnexpectedErrors("permissions.spec.ts");
}
