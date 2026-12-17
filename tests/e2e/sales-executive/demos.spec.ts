import assert from "node:assert/strict";
import { ensureLoggedInAsExecA, type CdpPage } from "./cdp-harness";

export async function runDemosSpec(page: CdpPage): Promise<void> {
  await ensureLoggedInAsExecA(page);
  await page.goto("/admin/sales/demos");
  await page.waitForText("Demo Requests");
  await page.screenshot("07-demo-requests.png");

  const listRes = await page.apiJson<{ items: Array<{ id: string; referenceCode: string; status: string }>; total: number }>(
    "/api/v1/platform/sales/demos",
  );
  assert.equal(listRes.status, 200);
  assert.ok((listRes.json?.data?.total ?? 0) >= 7);

  // Toggle calendar view
  await page.clickButtonText("Calendar agenda");
  await page.waitForText("Demo");

  // Open a demo detail page
  const firstDemo = listRes.json!.data!.items[0]!;
  await page.goto(`/admin/sales/demos/${firstDemo.id}`);
  await page.waitForText(firstDemo.referenceCode);

  page.assertZeroUnexpectedErrors("demos.spec.ts");
}
