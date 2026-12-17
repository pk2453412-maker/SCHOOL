import assert from "node:assert/strict";
import { loadSalesDemoCredentials, loginAsSalesExecutive, type CdpPage } from "./cdp-harness";

export async function runAssignmentIsolationSpec(page: CdpPage): Promise<void> {
  const creds = loadSalesDemoCredentials();

  // 1. Collect Executive B's record IDs while signed in as Executive B
  await loginAsSalesExecutive(page, creds.execBEmail, creds.execBPassword);
  const bLeads = await page.apiJson<{ items: Array<{ id: string; schoolName: string }> }>(
    "/api/v1/platform/sales/leads?pageSize=5",
  );
  const bProspects = await page.apiJson<{ items: Array<{ id: string }> }>(
    "/api/v1/platform/sales/prospects?pageSize=5",
  );
  const bDemos = await page.apiJson<{ items: Array<{ id: string }> }>(
    "/api/v1/platform/sales/demos?pageSize=5",
  );
  const bFollowUps = await page.apiJson<{ items: Array<{ id: string }> }>(
    "/api/v1/platform/sales/follow-ups",
  );
  const bOnb = await page.apiJson<{ items: Array<{ id: string }> }>(
    "/api/v1/platform/sales/onboarding",
  );

  const bLeadId = bLeads.json!.data!.items[0]!.id;
  const bLeadSchool = bLeads.json!.data!.items[0]!.schoolName;
  const bProspectId = bProspects.json!.data!.items[0]!.id;
  const bDemoId = bDemos.json!.data!.items[0]!.id;
  const bTaskId = bFollowUps.json!.data!.items[0]!.id;
  const bOnbId = bOnb.json!.data!.items[0]!.id;

  // 2. Sign in as Executive A and attempt direct access & mutations on every Executive B resource
  await loginAsSalesExecutive(page, creds.execAEmail, creds.execAPassword);

  assert.equal((await page.apiJson(`/api/v1/platform/sales/leads/${bLeadId}`)).status, 403);
  assert.equal(
    (
      await page.apiJson(`/api/v1/platform/sales/leads/${bLeadId}`, {
        method: "PATCH",
        body: { notes: "Cross-executive tamper attempt" },
      })
    ).status,
    403,
  );
  assert.equal(
    (
      await page.apiJson(`/api/v1/platform/sales/leads/${bLeadId}/convert`, {
        method: "POST",
        body: {},
      })
    ).status,
    403,
  );
  assert.equal((await page.apiJson(`/api/v1/platform/sales/prospects/${bProspectId}`)).status, 403);
  assert.equal(
    (
      await page.apiJson(`/api/v1/platform/sales/prospects/${bProspectId}`, {
        method: "PATCH",
        body: { notes: "Tamper" },
      })
    ).status,
    403,
  );
  assert.equal((await page.apiJson(`/api/v1/platform/sales/demos/${bDemoId}`)).status, 403);
  assert.equal(
    (
      await page.apiJson(`/api/v1/platform/sales/demos/${bDemoId}`, {
        method: "PATCH",
        body: { notes: "Tamper" },
      })
    ).status,
    403,
  );
  assert.equal(
    (
      await page.apiJson(`/api/v1/platform/sales/follow-ups/${bTaskId}`, {
        method: "PATCH",
        body: { status: "COMPLETED" },
      })
    ).status,
    403,
  );
  assert.equal((await page.apiJson(`/api/v1/platform/sales/onboarding/${bOnbId}`)).status, 403);
  assert.equal(
    (
      await page.apiJson(`/api/v1/platform/sales/onboarding/${bOnbId}`, {
        method: "PATCH",
        body: { notes: "Tamper" },
      })
    ).status,
    403,
  );

  // Also check browser UI blocks direct URL access without leaking Executive B school name
  await page.goto(`/admin/sales/leads/${bLeadId}`);
  await page.waitForText("assigned directly to you");
  const body = await page.getBodyText();
  assert.ok(!body.includes(bLeadSchool), "UI leaked Executive B school name on 403 page");

  page.assertZeroUnexpectedErrors("assignment-isolation.spec.ts");
}
