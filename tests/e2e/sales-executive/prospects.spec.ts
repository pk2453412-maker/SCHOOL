import assert from "node:assert/strict";
import { ensureLoggedInAsExecA, type CdpPage } from "./cdp-harness";

export async function runProspectsSpec(page: CdpPage): Promise<void> {
  await ensureLoggedInAsExecA(page);
  await page.goto("/admin/sales/prospects");
  await page.waitForText("ARC-DEMO-P");
  await page.screenshot("05-prospects-workspace.png");

  // Toggle pipeline board view
  await page.clickButtonText("Pipeline board");
  await page.waitForText("PROPOSAL SENT");

  const listRes = await page.apiJson<{ items: Array<{ id: string; schoolName: string }>; total: number }>(
    "/api/v1/platform/sales/prospects?page=0&pageSize=10",
  );
  assert.equal(listRes.status, 200);
  assert.ok((listRes.json?.data?.total ?? 0) >= 12);

  const prospect = listRes.json!.data!.items[0]!;
  await page.goto(`/admin/sales/prospects/${prospect.id}`);
  await page.waitForText(prospect.schoolName);
  await page.screenshot("06-prospect-detail.png");

  page.assertZeroUnexpectedErrors("prospects.spec.ts");
}
