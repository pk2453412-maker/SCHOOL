import assert from "node:assert/strict";
import { ensureLoggedInAsExecA, sleep, type CdpPage } from "./cdp-harness";

export async function runDashboardSpec(page: CdpPage): Promise<void> {
  await ensureLoggedInAsExecA(page);
  await page.goto("/admin/sales");
  await page.waitForText("Total Assigned Leads");

  // Verify metrics come from DB (Exec A has 26 assigned leads, 12 prospects, 3 onboarding)
  const api = await page.apiJson<{
    metrics: {
      totalAssignedLeads: number;
      qualifiedProspects: number;
      upcomingDemos: number;
      pendingFollowUps: number;
      schoolsConverted: number;
      schoolsInOnboarding: number;
    };
  }>("/api/v1/platform/sales/dashboard");
  assert.equal(api.status, 200);
  assert.ok((api.json?.data?.metrics.totalAssignedLeads ?? 0) >= 26);
  assert.ok((api.json?.data?.metrics.qualifiedProspects ?? 0) >= 12);

  await page.screenshot("01-sales-executive-dashboard.png");

  // Responsive checks across 320px, 390px, 768px, 1024px, 1440px, 1920px
  for (const width of [320, 390, 768, 1024, 1920, 1440]) {
    await page.setViewport(width, width < 768 ? 844 : 900);
    await sleep(250);
    const overflow = await page.hasHorizontalOverflow();
    assert.equal(
      overflow.overflow,
      false,
      `Dashboard horizontal overflow at ${width}px: scroll=${overflow.scrollWidth} client=${overflow.clientWidth}`,
    );
    if (width === 390) {
      await page.screenshot("11-mobile-dashboard.png");
    }
  }

  await page.setViewport(1440, 900);
  page.assertZeroUnexpectedErrors("dashboard.spec.ts");
}
