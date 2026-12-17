import assert from "node:assert/strict";
import { ensureLoggedInAsExecA, type CdpPage } from "./cdp-harness";

export async function runFollowUpsSpec(page: CdpPage): Promise<void> {
  await ensureLoggedInAsExecA(page);
  await page.goto("/admin/sales/follow-ups");
  await page.waitForText("Overdue");
  await page.screenshot("08-follow-ups-workspace.png");

  const api = await page.apiJson<{
    counts: { overdue: number; today: number; upcoming: number; completed: number };
  }>("/api/v1/platform/sales/follow-ups");
  assert.equal(api.status, 200);
  const counts = api.json!.data!.counts;
  assert.ok(counts.overdue >= 1, "Expected overdue follow-ups for Executive A");
  assert.ok(counts.today >= 1, "Expected today follow-ups for Executive A");
  assert.ok(counts.upcoming >= 1, "Expected upcoming follow-ups for Executive A");
  assert.ok(counts.completed >= 1, "Expected completed follow-ups for Executive A");

  // Switch between queue tabs and calendar timeline
  await page.clickButtonText("Completed");
  await page.clickButtonText("Follow-up Calendar");
  await page.waitForText("Tasks for");

  page.assertZeroUnexpectedErrors("follow-ups.spec.ts");
}
