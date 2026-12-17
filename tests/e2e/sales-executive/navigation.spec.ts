import assert from "node:assert/strict";
import { ensureLoggedInAsExecA, type CdpPage } from "./cdp-harness";

export async function runNavigationSpec(page: CdpPage): Promise<void> {
  await ensureLoggedInAsExecA(page);
  await page.goto("/admin/sales");
  await page.waitForText("Total Assigned Leads");

  const sidebarLinks = await page.evaluate<Array<{ label: string; href: string | null }>>(`
    Array.from(document.querySelectorAll('aside a, nav a')).map((el) => ({
      label: (el.textContent || '').trim(),
      href: el.getAttribute('href'),
    }))
  `);

  const hrefs = sidebarLinks.map((l) => l.href).filter(Boolean);
  for (const expectedRoute of [
    "/admin/sales",
    "/admin/sales/leads",
    "/admin/sales/prospects",
    "/admin/sales/demos",
    "/admin/sales/follow-ups",
    "/admin/sales/onboarding",
    "/admin/sales/analytics",
    "/admin/profile",
    "/admin/settings",
  ]) {
    assert.ok(hrefs.includes(expectedRoute), `Sidebar missing expected link ${expectedRoute}`);
  }

  for (const forbiddenRoute of [
    "/admin/schools",
    "/admin/billing",
    "/admin/domains",
    "/admin/system",
    "/platform/roles",
    "/admin/mobile-apps",
  ]) {
    assert.ok(!hrefs.includes(forbiddenRoute), `Sidebar illegally exposed ${forbiddenRoute}`);
  }

  await page.screenshot("02-complete-sidebar-and-dashboard.png");
  page.assertZeroUnexpectedErrors("navigation.spec.ts");
}
