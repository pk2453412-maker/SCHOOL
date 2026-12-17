import assert from "node:assert/strict";
import { ensureLoggedInAsExecA, type CdpPage } from "./cdp-harness";

export async function runCompleteWorkflowSpec(page: CdpPage): Promise<void> {
  // 1. Ensure logged in as Executive A & open dashboard
  await ensureLoggedInAsExecA(page);
  const dashBefore = await page.apiJson<{
    metrics: { qualifiedProspects: number; completedFollowUps: number; schoolsInOnboarding: number };
  }>("/api/v1/platform/sales/dashboard");
  assert.equal(dashBefore.status, 200);

  // 2. Open leads page & create a fresh fictional lead through the UI
  await page.goto("/admin/sales/leads");
  await page.waitForText("Arclivo Demo Academy");
  await page.clickButtonText("Create Lead");

  const uniqueSuffix = String(Date.now()).slice(-6);
  const schoolName = `Willowbrook E2E Test School ${uniqueSuffix}`;
  await page.waitForSelector("#nl-school");
  await page.fillByLabel("School name", schoolName);
  await page.fillByLabel("Contact person", "Dr. Karthik Menon");
  await page.fillByLabel("Work email", `karthik.${uniqueSuffix}@willowbrook-demo.example`);
  await page.fillByLabel("Phone number", `+91-90000-${uniqueSuffix.slice(0, 5)}`);
  await page.fillByLabel("Role / designation", "Principal");
  await page.fillByLabel("City", "Vadodara");
  await page.fillByLabel("State / province", "Gujarat");
  await page.click('form button[type="submit"]');
  await page.waitForText(schoolName);

  const searchRes = await page.apiJson<{ items: Array<{ id: string; schoolName: string; status: string }> }>(
    `/api/v1/platform/sales/leads?q=${encodeURIComponent(schoolName)}`,
  );
  assert.equal(searchRes.status, 200);
  const lead = searchRes.json!.data!.items.find((i) => i.schoolName === schoolName);
  assert.ok(lead, "Newly created lead not persisted in DB");

  // 3. Open lead detail, update info & log interaction, create & complete follow-up, qualify, convert to prospect
  await page.goto(`/admin/sales/leads/${lead.id}`);
  await page.waitForText(schoolName);

  // Update notes & move to CONTACTED -> QUALIFIED
  const contactRes = await page.apiJson(`/api/v1/platform/sales/leads/${lead.id}`, {
    method: "PATCH",
    body: { status: "CONTACTED", note: "Called Principal; interested in fees + attendance ERP." },
  });
  assert.equal(contactRes.status, 200);

  // Create a follow-up for this lead & mark it completed
  const followUpRes = await page.apiJson<{ id: string }>("/api/v1/platform/sales/follow-ups", {
    method: "POST",
    body: {
      leadId: lead.id,
      title: "Confirm demo participants",
      followUpType: "CALL",
      priority: "HIGH",
      dueAt: new Date(Date.now() + 3600_000).toISOString(),
    },
  });
  assert.equal(followUpRes.status, 201);
  const completeFu = await page.apiJson(`/api/v1/platform/sales/follow-ups/${followUpRes.json!.data!.id}`, {
    method: "PATCH",
    body: { status: "COMPLETED", outcomeNotes: "Confirmed attendees for platform walkthrough." },
  });
  assert.equal(completeFu.status, 200);

  // Qualify & convert lead to prospect
  const qualRes = await page.apiJson(`/api/v1/platform/sales/leads/${lead.id}`, {
    method: "PATCH",
    body: { status: "QUALIFIED", note: "Budget and timeline verified." },
  });
  assert.equal(qualRes.status, 200);

  const convertRes = await page.apiJson<{ id: string; stage: string }>(
    `/api/v1/platform/sales/leads/${lead.id}/convert`,
    {
      method: "POST",
      body: {
        requirementsSummary: "1200 students, K-12 CBSE, fees + attendance + portal",
        targetTimeline: "Academic Session 2027-28",
      },
    },
  );
  assert.equal(convertRes.status, 201);
  const prospectId = convertRes.json!.data!.id;

  // Duplicate conversion must fail with 409
  const dupConvert = await page.apiJson(`/api/v1/platform/sales/leads/${lead.id}/convert`, {
    method: "POST",
    body: {},
  });
  assert.equal(dupConvert.status, 409);

  // 4. Open prospect, schedule a demo, confirm & complete demo
  await page.goto(`/admin/sales/prospects/${prospectId}`);
  await page.waitForText(schoolName);

  const demoCreate = await page.apiJson<{ id: string }>("/api/v1/platform/sales/demos", {
    method: "POST",
    body: {
      leadId: lead.id,
      demoType: "PLATFORM_WALKTHROUGH",
      requestedDate: new Date(Date.now() + 86_400_000).toISOString(),
      preferredTimeSlot: "11:00 AM - 11:45 AM",
      timezone: "Asia/Kolkata",
      notes: "Complete walkthrough for Principal and IT Coordinator.",
    },
  });
  assert.equal(demoCreate.status, 201);
  const demoId = demoCreate.json!.data!.id;

  await page.goto(`/admin/sales/demos/${demoId}`);
  await page.waitForText(schoolName);

  const confirmDemo = await page.apiJson(`/api/v1/platform/sales/demos/${demoId}`, {
    method: "PATCH",
    body: { status: "CONFIRMED", confirmedAt: new Date(Date.now() + 86_400_000).toISOString() },
  });
  assert.equal(confirmDemo.status, 200);

  const completeDemo = await page.apiJson(`/api/v1/platform/sales/demos/${demoId}`, {
    method: "PATCH",
    body: { status: "COMPLETED", outcomeSummary: "Demo completed; school approved onboarding intake." },
  });
  assert.equal(completeDemo.status, 200);

  // Advance prospect to WON and start onboarding handoff
  const winProspect = await page.apiJson(`/api/v1/platform/sales/prospects/${prospectId}`, {
    method: "PATCH",
    body: { stage: "PROPOSAL_SENT" },
  });
  assert.equal(winProspect.status, 200);
  const winProspectFinal = await page.apiJson(`/api/v1/platform/sales/prospects/${prospectId}`, {
    method: "PATCH",
    body: { stage: "WON" },
  });
  assert.equal(winProspectFinal.status, 200);

  const onbCreate = await page.apiJson<{ id: string; stage: string }>("/api/v1/platform/sales/onboarding", {
    method: "POST",
    body: { leadId: lead.id, pendingRequirements: "Collect final board affiliation doc" },
  });
  assert.equal(onbCreate.status, 201);
  const onbId = onbCreate.json!.data!.id;

  await page.goto(`/admin/sales/onboarding/${onbId}`);
  await page.waitForText(schoolName);

  const advanceOnb = await page.apiJson<{ stage: string }>(`/api/v1/platform/sales/onboarding/${onbId}`, {
    method: "PATCH",
    body: {
      stage: "SCHOOL_INFO_COLLECTED",
      checklist: {
        discoveryNotesVerified: true,
        schoolProfileCollected: true,
        campusStructureConfirmed: true,
        planAndModulesConfirmed: true,
        websiteTemplateSelected: false,
        primaryContactVerified: true,
        handoffPacketReviewed: false,
      },
    },
  });
  assert.equal(advanceOnb.status, 200);

  // 5. Verify updated analytics metrics reflect PostgreSQL persistence
  await page.goto("/admin/sales/analytics");
  await page.waitForText("Assigned Executive Only");
  const dashAfter = await page.apiJson<{
    metrics: { qualifiedProspects: number; completedFollowUps: number; schoolsInOnboarding: number };
  }>("/api/v1/platform/sales/dashboard");
  assert.equal(dashAfter.status, 200);
  assert.ok(
    dashAfter.json!.data!.metrics.qualifiedProspects >= dashBefore.json!.data!.metrics.qualifiedProspects + 1,
  );
  assert.ok(
    dashAfter.json!.data!.metrics.completedFollowUps >= dashBefore.json!.data!.metrics.completedFollowUps + 1,
  );
  assert.ok(
    dashAfter.json!.data!.metrics.schoolsInOnboarding >= dashBefore.json!.data!.metrics.schoolsInOnboarding + 1,
  );

  page.assertZeroUnexpectedErrors("complete-workflow.spec.ts");
}
