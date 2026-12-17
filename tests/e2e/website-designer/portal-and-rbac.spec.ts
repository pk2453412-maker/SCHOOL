import assert from "node:assert/strict";
import { ensureLoggedInAsDesigner, loginAsWebsiteDesigner, type DesignerCdpPage } from "./cdp-harness";

export async function runPortalAndRbacSpec(page: DesignerCdpPage): Promise<void> {
  await loginAsWebsiteDesigner(page);
  await ensureLoggedInAsDesigner(page);

  await page.setViewport(1440, 900);
  await page.goto("/admin/websites");
  await page.waitForText("School Websites Workspace");
  await page.waitForText("Sunrise Public School");
  await page.screenshot("designer-dashboard.png");

  // Verify Website Designer sidebar studio groups and absence of privileged admin menus
  const sidebarText = await page.evaluate<string>(`(() => {
    const aside = document.querySelector('aside, nav');
    return aside ? aside.innerText : '';
  })()`);
  assert.ok(sidebarText.includes("Assigned websites"), "Missing 'Assigned websites' sidebar item");
  assert.ok(sidebarText.includes("Template gallery"), "Missing 'Template gallery' sidebar item");
  assert.ok(sidebarText.includes("Section library"), "Missing 'Section library' sidebar item");
  assert.ok(!sidebarText.includes("Billing plans"), "Unauthorized Billing menu exposed");
  assert.ok(!sidebarText.includes("System health"), "Unauthorized Operations menu exposed");
  assert.ok(!sidebarText.includes("Roles and assignments"), "Unauthorized Roles menu exposed");

  // Mobile dashboard screenshot at 390px
  await page.setViewport(390, 844);
  const mobileOverflow = await page.evaluate<{ overflow: boolean; scrollWidth: number; clientWidth: number }>(
    `({ overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth + 2, scrollWidth: document.documentElement.scrollWidth, clientWidth: document.documentElement.clientWidth })`,
  );
  assert.equal(mobileOverflow.overflow, false, `Mobile dashboard overflowed: ${JSON.stringify(mobileOverflow)}`);
  await page.screenshot("mobile-dashboard.png");
  await page.setViewport(1440, 900);

  // RBAC Negative Checks (API & Routes)
  const billingCheck = await page.apiJson("/api/v1/platform/sales/dashboard");
  assert.equal(billingCheck.status, 403, "Designer should get 403 on sales dashboard API");

  const unassignedId = "00000000-0000-4000-8000-000000000999";
  const tenantIsolationCheck = await page.apiJson(`/api/v1/website-builder/websites/${unassignedId}/draft`);
  assert.ok(
    tenantIsolationCheck.status === 403 || tenantIsolationCheck.status === 404,
    `Expected 403/404 on unassigned website draft, got ${tenantIsolationCheck.status}`,
  );

  // Verify designer cannot directly publish candidate releases (lacks platform.websites.publish)
  const sunriseWebsiteId = "cf715c81-bb75-4ccf-9977-a86fbeb0f021";
  const publishCheck = await page.apiJson(`/api/v1/websites/${sunriseWebsiteId}/releases/${unassignedId}/publish`, {
    method: "POST",
  });
  assert.ok(
    publishCheck.status === 403 || publishCheck.status === 404,
    `Expected 403/404 on direct publish action for designer, got ${publishCheck.status}`,
  );

  // Direct route checks for unauthorized admin pages
  await page.goto("/admin/system");
  const systemText = await page.getBodyText();
  assert.ok(
    systemText.includes("Access") || systemText.includes("Denied") || systemText.includes("permission") || !(await page.getUrl()).endsWith("/admin/system"),
    "Designer must not access /admin/system",
  );

  page.assertZeroUnexpectedErrors("portal-and-rbac.spec.ts");
}
