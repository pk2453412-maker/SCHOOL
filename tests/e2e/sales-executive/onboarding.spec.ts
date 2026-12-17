import assert from "node:assert/strict";
import { ensureLoggedInAsExecA, type CdpPage } from "./cdp-harness";

export async function runOnboardingSpec(page: CdpPage): Promise<void> {
  await ensureLoggedInAsExecA(page);
  await page.goto("/admin/sales/onboarding");
  await page.waitForText("Arclivo Demo Academy");
  await page.screenshot("09-school-onboarding.png");

  const api = await page.apiJson<{
    items: Array<{ id: string; schoolName: string; stage: string }>;
    canProvisionSchools: boolean;
  }>("/api/v1/platform/sales/onboarding");
  assert.equal(api.status, 200);
  assert.equal(api.json?.data?.canProvisionSchools, false);
  assert.ok((api.json?.data?.items.length ?? 0) >= 3);

  const first = api.json!.data!.items[0]!;
  await page.goto(`/admin/sales/onboarding/${first.id}`);
  await page.waitForText("Intake & Requirements");
  await page.waitForText("Operational stages (restricted to authorized platform teams)");

  // Verify operational stages are blocked server-side for SALES_EXECUTIVE
  const blockedRes = await page.apiJson(`/api/v1/platform/sales/onboarding/${first.id}`, {
    method: "PATCH",
    body: { stage: "SCHOOL_CONFIGURATION" },
  });
  assert.equal(blockedRes.status, 403);

  page.assertZeroUnexpectedErrors("onboarding.spec.ts");
}
