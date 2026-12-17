import assert from "node:assert/strict";
import { ensureLoggedInAsExecA, type CdpPage } from "./cdp-harness";

export async function runLeadsSpec(page: CdpPage): Promise<void> {
  await ensureLoggedInAsExecA(page);
  await page.goto("/admin/sales/leads");
  await page.waitForText("ARC-DEMO-L");
  await page.screenshot("03-leads-workspace.png");

  await page.fillByLabel("Search", "Arclivo Demo Academy");
  await page.waitForText("Arclivo Demo Academy");

  // Verify server-side filter returns scoped results
  const filtered = await page.apiJson<{ items: Array<{ id: string; schoolName: string }>; total: number }>(
    "/api/v1/platform/sales/leads?status=WON&q=Arclivo",
  );
  assert.equal(filtered.status, 200);
  assert.ok((filtered.json?.data?.items.length ?? 0) >= 1);
  const firstLead = filtered.json!.data!.items[0]!;

  // Navigate to lead detail page
  await page.goto(`/admin/sales/leads/${firstLead.id}`);
  await page.waitForText(firstLead.schoolName);
  await page.waitForText("Activity Timeline");
  await page.screenshot("04-lead-detail.png");

  page.assertZeroUnexpectedErrors("leads.spec.ts");
}
