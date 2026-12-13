import { beforeEach, describe, expect, it } from "vitest";
import { dbStore, mockState, resetMockCommDb, SCHOOL_A, SCHOOL_B } from "./db-mock";
import {
  configureSmsDltAccount,
  connectSmtpAccount,
  connectWhatsAppAccount,
  listChannelSettingsAndProviders,
  runProviderHealthCheck,
  sendTestProviderMessage,
  subscribeWebPush,
  unsubscribeWebPush,
  upsertChannelSettings,
} from "@/server/communication/provider-adapters.service";
import {
  addOrClearSuppression,
  approveMessageTemplateVersion,
  createOrUpdateMessageTemplate,
  listMessageTemplates,
  previewAudienceEligibility,
  updateContactConsent,
} from "@/server/communication/templates-consent.service";
import {
  approveOrCancelCampaign,
  createCampaignDraft,
  dispatchCampaignNow,
  upsertBudgetPolicy,
} from "@/server/communication/campaigns-dispatch.service";

describe("Phase 25 — Providers, Encryption, Consent, Multi-Child Deduplication & Budgets", () => {
  beforeEach(() => {
    resetMockCommDb();
  });

  it("connects WhatsApp/SMTP securely with masked secrets, blocks cross-school phone conflicts, and fails closed on DLT SMS", async () => {
    const waConn = await connectWhatsAppAccount({
      wabaId: "waba_alpha_1",
      phoneNumberId: "pn_alpha_001",
      displayPhoneNumber: "+919800001001",
      businessName: "Sunrise International",
      accessToken: "EAAG_super_secret_token_99999",
      appSecret: "app_secret_99999",
      simulateSandbox: true,
    });
    expect(waConn.health.ok).toBe(true);
    expect(waConn.health.executionMode).toBe("SANDBOX_SIMULATED");

    // Plaintext secret is NEVER stored unencrypted or returned in settings list
    const settingsView = await listChannelSettingsAndProviders();
    const waSummary = settingsView.providers.find((p) => p.id === waConn.providerAccountId)!;
    expect(JSON.stringify(waSummary)).not.toContain("EAAG_super_secret_token_99999");
    expect(waSummary.maskedCredentials.some((c) => c.maskedHint.includes("****"))).toBe(true);

    // Cross-school phone_number_id conflict is rejected
    mockState.schoolId = SCHOOL_B;
    await expect(
      connectWhatsAppAccount({
        wabaId: "waba_beta_2",
        phoneNumberId: "pn_alpha_001",
        displayPhoneNumber: "+919800001001",
        businessName: "Oakridge Conflict",
        simulateSandbox: true,
      }),
    ).rejects.toThrow(/already bound/i);

    mockState.schoolId = SCHOOL_A;
    const smtp = await connectSmtpAccount({
      host: "smtp.sunrise.edu.in",
      port: 587,
      fromEmail: "alerts@sunrise.edu.in",
      fromName: "Sunrise School",
      password: "smtp-secret-password-99",
      spfConfigured: true,
      dkimConfigured: true,
      dmarcConfigured: true,
      simulateLocalCapture: true,
    });
    expect(smtp.health.ok).toBe(true);
    expect(smtp.deliverabilityChecklist.overallReady).toBe(true);

    // Health check & explicit test send work only with explicit confirmation
    const probe = await runProviderHealthCheck(smtp.providerAccountId);
    expect(probe.health.ok).toBe(true);
    const testSend = await sendTestProviderMessage({
      providerAccountId: smtp.providerAccountId,
      recipientAddress: "principal@sunrise.edu.in",
      confirmExplicitTestSend: true,
      bodyText: "SMTP verification message",
    });
    expect(testSend.accepted).toBe(true);
    expect(testSend.status).toBe("PROVIDER_ACCEPTED");

    // DLT SMS remains disabled until configured with DLT Entity + Header
    const smsUnconfigured = await configureSmsDltAccount({
      providerName: "INDIA_DLT_GATEWAY",
      enabled: false,
    });
    expect(smsUnconfigured.health.ok).toBe(false);
    expect(smsUnconfigured.health.executionMode).toBe("DISABLED");

    // Channel settings & Web Push subscribe/unsubscribe
    const chanCfg = await upsertChannelSettings({
      channel: "WHATSAPP",
      enabled: true,
      displayName: "Sunrise WA Desk",
      quietHoursStart: 22,
      quietHoursEnd: 6,
    });
    expect(chanCfg.enabled).toBe(true);

    const sub = await subscribeWebPush({
      endpoint: "https://push.example.com/sub/browser-1",
      keys: { p256dh: "BOrExamplePublicKey1234567890", auth: "authSecret123" },
    });
    expect(sub.isActive).toBe(true);
    const unsub = await unsubscribeWebPush("https://push.example.com/sub/browser-1");
    expect(unsub.revokedCount).toBe(1);
  });

  it("seeds 44 EN/HI templates, validates consent/suppressions/custody, deduplicates siblings properly, and enforces budget cap", async () => {
    const listed = await listMessageTemplates();
    expect(listed.total).toBeGreaterThanOrEqual(40);
    expect(listed.templates.some((t) => t.language === "hi")).toBe(true);

    const createdTpl = await createOrUpdateMessageTemplate({
      code: "custom.ptm.alert",
      name: "Custom PTM Reminder",
      channel: "WHATSAPP",
      purpose: "ANNOUNCEMENT",
      language: "en",
      bodyText: "Dear {{guardian_name}}, PTM for {{student_name}}.",
      variables: ["guardian_name", "student_name"],
    });
    expect(createdTpl.version?.status).toBe("PENDING_APPROVAL");

    const approvedTpl = await approveMessageTemplateVersion(
      createdTpl.templateId,
      String(createdTpl.version!.id),
      "APPROVED",
    );
    expect(approvedTpl.status).toBe("APPROVED");

    // Seed two siblings sharing ONE guardian (+919876500001) + one opted-out guardian (+919876500002)
    const guardian1Id = "00000000-0000-4000-8000-000000000301";
    const guardian2Id = "00000000-0000-4000-8000-000000000302";
    const student1Id = "00000000-0000-4000-8000-000000000401";
    const student2Id = "00000000-0000-4000-8000-000000000402";
    const student3Id = "00000000-0000-4000-8000-000000000403";

    dbStore.studentGuardians.set(guardian1Id, {
      id: guardian1Id,
      schoolId: SCHOOL_A,
      fullName: "Meera Kapoor",
      phone: "+919876500001",
      email: "meera@example.com",
    });
    dbStore.studentGuardians.set(guardian2Id, {
      id: guardian2Id,
      schoolId: SCHOOL_A,
      fullName: "Opted Out Guardian",
      phone: "+919876500002",
      email: "optout@example.com",
    });

    for (const [sid, name, gid] of [
      [student1Id, "Aarav Kapoor", guardian1Id],
      [student2Id, "Ananya Kapoor", guardian1Id],
      [student3Id, "Vihaan Verma", guardian2Id],
    ]) {
      dbStore.students.set(sid, {
        id: sid,
        schoolId: SCHOOL_A,
        preferredDisplayName: name,
        status: "ACTIVE",
      });
      dbStore.studentEnrollments.set(`enr-${sid}`, {
        id: `enr-${sid}`,
        schoolId: SCHOOL_A,
        studentId: sid,
        className: "VIII",
        status: "ACTIVE",
      });
      dbStore.studentGuardianRelationships.set(`rel-${sid}`, {
        id: `rel-${sid}`,
        schoolId: SCHOOL_A,
        studentId: sid,
        guardianId: gid,
        status: "ACTIVE",
        canReceiveNotifications: true,
      });
    }

    const endpoint2Id = "00000000-0000-4000-8000-000000000502";
    dbStore.contactEndpoints.set(endpoint2Id, {
      id: endpoint2Id,
      schoolId: SCHOOL_A,
      ownerType: "GUARDIAN",
      ownerId: guardian2Id,
      channel: "WHATSAPP",
      normalizedEndpoint: "+919876500002",
    });
    await updateContactConsent({
      contactEndpointId: endpoint2Id,
      channel: "WHATSAPP",
      purpose: "ANNOUNCEMENT",
      status: "WITHDRAWN",
      source: "PARENT_OPTOUT",
    });
    await updateContactConsent({
      contactEndpointId: endpoint2Id,
      channel: "WHATSAPP",
      purpose: "FEE_FINANCE",
      status: "WITHDRAWN",
      source: "PARENT_OPTOUT",
    });
    await addOrClearSuppression({
      action: "ADD",
      channel: "EMAIL",
      endpoint: "optout@example.com",
      reason: "HARD_BOUNCE",
    });

    // 1. General announcement merges 2 siblings for Guardian 1 -> 1 message, excludes Guardian 2
    const annPreview = await previewAudienceEligibility({
      scope: "CLASS",
      channel: "WHATSAPP",
      purpose: "ANNOUNCEMENT",
      requiresStudentContextSplit: false,
      templateText: "School closed tomorrow.",
    });
    expect(annPreview.eligibleCount).toBe(1);
    expect(annPreview.deduplicatedCount).toBe(1);
    expect(annPreview.excludedCount).toBe(1);

    // 2. Fee reminder keeps BOTH student contexts distinct -> 2 messages
    const feePreview = await previewAudienceEligibility({
      scope: "CLASS",
      channel: "WHATSAPP",
      purpose: "FEE_FINANCE",
      requiresStudentContextSplit: true,
      templateText: "Fee reminder for {{student_name}}",
    });
    expect(feePreview.eligibleCount).toBe(2);

    // Create WhatsApp sandbox account + tight budget cap (only 100 paise -> permits 1 WhatsApp @ 85p, blocks 2nd!)
    await connectWhatsAppAccount({
      wabaId: "waba_budget",
      phoneNumberId: "pn_budget",
      displayPhoneNumber: "+919800001002",
      businessName: "Sunrise Budget WA",
      simulateSandbox: true,
    });
    const now = new Date();
    const monthKey = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
    await upsertBudgetPolicy({
      monthKey,
      currency: "INR",
      monthlyBudgetMinor: 100,
      dailyMessageLimit: 100,
    });

    // Dispatch campaign with 2 sibling fee messages -> 1st succeeds, 2nd hits BUDGET_EXHAUSTED!
    const feeCmp = await createCampaignDraft({
      title: "Q2 Sibling Fee Campaign",
      channel: "WHATSAPP",
      purpose: "FEE_FINANCE",
      templateId: createdTpl.templateId,
      bodyText: "Fee reminder notice",
      targetFilters: { scope: "CLASS", requiresStudentContextSplit: true },
      requiresApproval: true,
    });
    expect(feeCmp.campaign.status).toBe("PENDING_APPROVAL");
    await approveOrCancelCampaign(feeCmp.campaign.id, "APPROVED");

    const dispatchRes = await dispatchCampaignNow(feeCmp.campaign.id);
    expect(dispatchRes.dispatchedCount).toBe(1);
    expect(dispatchRes.failedCount).toBe(1);
  });
});
