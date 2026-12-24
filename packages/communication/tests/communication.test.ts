import crypto from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  BUILT_IN_COMMUNICATION_TEMPLATES,
  COMMUNICATION_JOB_NAMES,
  InAppNotificationProvider,
  MetaWhatsAppProvider,
  MobilePushFoundationProvider,
  SmsDltProvider,
  SmtpEmailProvider,
  WebPushProvider,
  assertAudienceScopeAuthorized,
  assertCanPublishAnnouncement,
  assertErpEventSafeToNotify,
  assertExternalDispatchExcludesInternalNotes,
  assertSafeOutboundHost,
  assertValidCampaignTransition,
  buildCampaignSnapshotHash,
  computeDeliveryMetrics,
  computeWebhookHmacSha256,
  createVapidJwt,
  decryptCommunicationSecret,
  deduplicateResolvedRecipients,
  encryptCommunicationSecret,
  encryptWebPushPayload,
  escapeCsvFormulaCell,
  evaluateDirectMessageSupervision,
  evaluateEmailDeliverability,
  evaluateInboxPrivacyExposure,
  evaluateQuietHoursWindow,
  evaluateRecipientEligibility,
  evaluateRetryPolicy,
  evaluateWhatsAppWindow,
  executeCommunicationBackgroundJob,
  generateVapidKeyPair,
  maskSecretValue,
  renderSafeTemplate,
  requiresCampaignApproval,
  resolveMonotonicDeliveryStatus,
  tryReserveCommunicationBudget,
  validateCommunicationAttachment,
} from "../src/index.js";

describe("@arclivo/communication core guarantees", () => {
  it("encrypts, masks, and validates outbound hosts against SSRF", () => {
    const key = "unit-test-comm-secret-key-2027-secure";
    const secret = "EAAG_super_secret_meta_token_12345";
    const cipher = encryptCommunicationSecret(secret, key);
    expect(cipher.startsWith("v1:")).toBe(true);
    expect(decryptCommunicationSecret(cipher, key)).toBe(secret);
    expect(maskSecretValue(secret)).toBe("EAA****2345");

    expect(() => assertSafeOutboundHost("http://169.254.169.254/latest/meta-data")).toThrow();
    expect(() => assertSafeOutboundHost("https://127.0.0.1:8080/hook")).toThrow();
    expect(() => assertSafeOutboundHost("https://localhost/api")).toThrow();
    expect(assertSafeOutboundHost("https://graph.facebook.com/v21.0/messages")).toBe(
      "graph.facebook.com",
    );
  });

  it("enforces Meta WhatsApp 24h window, template rules, HMAC verification, and monotonic delivery", async () => {
    const closedWindow = evaluateWhatsAppWindow({
      lastInboundAt: new Date(Date.now() - 25 * 3600 * 1000),
    });
    expect(closedWindow.windowOpen).toBe(false);
    expect(closedWindow.requiresApprovedTemplate).toBe(true);

    const openWindow = evaluateWhatsAppWindow({
      lastInboundAt: new Date(Date.now() - 2 * 3600 * 1000),
    });
    expect(openWindow.windowOpen).toBe(true);

    const wa = new MetaWhatsAppProvider({
      wabaId: "waba_100",
      phoneNumberId: "pn_200",
      displayPhoneNumber: "+919800000001",
      businessName: "Arclivo Demo School",
      appSecret: "meta-app-secret-unit-test",
      webhookVerifyToken: "verify-token-unit",
      simulateSandbox: true,
    });

    // Free-form text rejected when 24h window is closed
    const freeFormRejected = await wa.sendMessage({
      schoolId: "00000000-0000-4000-8000-000000000001",
      messageId: "msg-1",
      idempotencyKey: "idem-1",
      channel: "WHATSAPP",
      purpose: "GENERAL_SUPPORT",
      recipientAddress: "9876543210",
      bodyText: "Hello parent without inbound message",
    });
    expect(freeFormRejected.accepted).toBe(false);
    expect(freeFormRejected.failureClass).toBe("WINDOW_EXPIRED");

    // Approved template succeeds in sandbox mode
    const templateSent = await wa.sendMessage({
      schoolId: "00000000-0000-4000-8000-000000000001",
      messageId: "msg-2",
      idempotencyKey: "idem-2",
      channel: "WHATSAPP",
      purpose: "FEE_FINANCE",
      recipientAddress: "+919876543210",
      templateCode: "fee.reminder_due.en",
      bodyText: "Fee due reminder",
      templateVariables: { student_name: "Aarav" },
    });
    expect(templateSent.accepted).toBe(true);
    expect(templateSent.simulated).toBe(true);
    expect(templateSent.status).toBe("PROVIDER_ACCEPTED");

    // Webhook HMAC verification & mismatch guard
    const webhookBody = JSON.stringify({
      entry: [
        {
          id: "waba_100",
          changes: [
            {
              value: {
                metadata: { phone_number_id: "pn_200" },
                statuses: [{ id: "wamid.1", status: "delivered", timestamp: "1760000100" }],
              },
            },
          ],
        },
      ],
    });
    const validSig = computeWebhookHmacSha256(webhookBody, "meta-app-secret-unit-test");
    const verified = await wa.verifyWebhook({
      endpointId: "ep-1",
      rawBody: webhookBody,
      headers: { "x-hub-signature-256": validSig },
    });
    expect(verified.verified).toBe(true);

    const tampered = await wa.verifyWebhook({
      endpointId: "ep-1",
      rawBody: webhookBody,
      headers: { "x-hub-signature-256": "sha256=deadbeef" },
    });
    expect(tampered.verified).toBe(false);

    // Out-of-order monotonic delivery status guard
    expect(resolveMonotonicDeliveryStatus("READ", "DELIVERED")).toEqual({
      shouldUpdate: false,
      nextStatus: "READ",
    });
    expect(resolveMonotonicDeliveryStatus("PROVIDER_ACCEPTED", "DELIVERED")).toEqual({
      shouldUpdate: true,
      nextStatus: "DELIVERED",
    });
  });

  it("blocks SMTP CRLF injection, keeps DLT SMS & mobile push fail-closed, and encrypts Web Push RFC8291", async () => {
    const smtp = new SmtpEmailProvider({
      host: "smtp.example.edu",
      port: 587,
      fromEmail: "noreply@example.edu",
      fromName: "Example School",
      simulateLocalCapture: true,
    });
    const injected = await smtp.sendMessage({
      schoolId: "00000000-0000-4000-8000-000000000001",
      messageId: "mail-1",
      idempotencyKey: "idem-mail-1",
      channel: "EMAIL",
      purpose: "ANNOUNCEMENT",
      recipientAddress: "parent@example.com\r\nBcc: evil@attacker.tld",
      subject: "Normal Subject",
      bodyText: "Body",
    });
    expect(injected.accepted).toBe(false);

    const deliverability = evaluateEmailDeliverability({
      spfConfigured: true,
      dkimConfigured: false,
      dmarcConfigured: true,
    });
    expect(deliverability.overallReady).toBe(false);

    const smsDisabled = new SmsDltProvider({
      providerName: "INDIA_DLT",
      enabled: false,
    });
    const smsRes = await smsDisabled.sendMessage({
      schoolId: "00000000-0000-4000-8000-000000000001",
      messageId: "sms-1",
      idempotencyKey: "idem-sms-1",
      channel: "SMS",
      purpose: "ATTENDANCE",
      recipientAddress: "9876543210",
      bodyText: "Test",
    });
    expect(smsRes.accepted).toBe(false);
    expect(smsRes.failureClass).toBe("CHANNEL_DISABLED");

    const mobileStub = new MobilePushFoundationProvider();
    expect((await mobileStub.validateConfiguration()).executionMode).toBe("DISABLED");

    // Web Push standards VAPID + RFC 8291 payload encryption
    const vapid = generateVapidKeyPair();
    const jwt = createVapidJwt({
      audienceOrigin: "https://fcm.googleapis.com",
      subject: "mailto:admin@arclivo.example",
      privateKeyPem: vapid.privateKeyPem,
    });
    expect(jwt.split(".")).toHaveLength(3);

    const browserPair = crypto.createECDH("prime256v1");
    browserPair.generateKeys();
    const authBytes = crypto.randomBytes(16);
    const toUrl = (b: Buffer) =>
      b.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
    const encrypted = encryptWebPushPayload({
      plaintext: JSON.stringify({ title: "Notice", body: "Verified Web Push" }),
      subscriberP256dhBase64Url: toUrl(browserPair.getPublicKey()),
      subscriberAuthBase64Url: toUrl(authBytes),
    });
    expect(encrypted.ciphertextBody.length).toBeGreaterThan(90);

    const wp = new WebPushProvider({
      vapidSubject: "mailto:admin@arclivo.example",
      vapidPublicKey: vapid.publicKeyBase64Url,
      vapidPrivateKeyPem: vapid.privateKeyPem,
      simulateSandbox: true,
    });
    expect((await wp.validateConfiguration()).ok).toBe(true);
    expect((await new InAppNotificationProvider().validateConfiguration()).ok).toBe(true);
  });

  it("handles multi-child deduplication, consent/custody guards, 44 templates, and campaign snapshots", () => {
    // Announcement shared across 2 siblings -> deduplicates to 1 recipient
    const announcementDedupe = deduplicateResolvedRecipients([
      {
        schoolId: "00000000-0000-4000-8000-000000000001",
        channel: "WHATSAPP",
        purpose: "ANNOUNCEMENT",
        businessEventKey: "ann:1",
        studentId: "stu-1",
        rawAddress: "9876543210",
        displayName: "Parent A",
        requiresStudentContextSplit: false,
      },
      {
        schoolId: "00000000-0000-4000-8000-000000000001",
        channel: "WHATSAPP",
        purpose: "ANNOUNCEMENT",
        businessEventKey: "ann:1",
        studentId: "stu-2",
        rawAddress: "+919876543210",
        displayName: "Parent A",
        requiresStudentContextSplit: false,
      },
    ]);
    expect(announcementDedupe.uniqueRecipients).toHaveLength(1);
    expect(announcementDedupe.skippedDuplicates).toBe(1);

    // Student-specific fee reminder across 2 siblings -> preserves BOTH distinct student contexts!
    const feeDedupe = deduplicateResolvedRecipients([
      {
        schoolId: "00000000-0000-4000-8000-000000000001",
        channel: "WHATSAPP",
        purpose: "FEE_FINANCE",
        businessEventKey: "fee:term1",
        studentId: "stu-1",
        rawAddress: "+919876543210",
        displayName: "Parent A",
        requiresStudentContextSplit: true,
      },
      {
        schoolId: "00000000-0000-4000-8000-000000000001",
        channel: "WHATSAPP",
        purpose: "FEE_FINANCE",
        businessEventKey: "fee:term1",
        studentId: "stu-2",
        rawAddress: "+919876543210",
        displayName: "Parent A",
        requiresStudentContextSplit: true,
      },
    ]);
    expect(feeDedupe.uniqueRecipients).toHaveLength(2);

    expect(
      evaluateRecipientEligibility({
        channel: "WHATSAPP",
        purpose: "PROMOTIONAL",
        consentStatus: "NOT_REQUIRED_UNDER_APPROVED_POLICY",
        isSuppressed: false,
      }).eligible,
    ).toBe(false);

    expect(
      evaluateRecipientEligibility({
        channel: "EMAIL",
        purpose: "FEE_FINANCE",
        consentStatus: "GRANTED",
        isSuppressed: false,
        isCustodyRestricted: true,
      }).eligible,
    ).toBe(false);

    // Template library size >= 40 and unique codes
    expect(BUILT_IN_COMMUNICATION_TEMPLATES.length).toBeGreaterThanOrEqual(40);
    expect(new Set(BUILT_IN_COMMUNICATION_TEMPLATES.map((t) => t.code)).size).toBe(
      BUILT_IN_COMMUNICATION_TEMPLATES.length,
    );

    const rendered = renderSafeTemplate({
      templateText: "Hello {{name}}, fee is {{amount}}",
      variables: { name: "<script>alert(1)</script>", amount: "5000" },
      allowedVariables: ["name", "amount"],
      htmlEscapeValues: true,
    });
    expect(rendered.rendered).not.toContain("<script>");

    const snap1 = buildCampaignSnapshotHash({
      schoolId: "s1",
      campaignId: "c1",
      channel: "EMAIL",
      purpose: "ANNOUNCEMENT",
      bodyText: "Approved text",
      targetFilterJson: { scope: "CLASS" },
      eligibleCount: 40,
    });
    const snap2 = buildCampaignSnapshotHash({
      schoolId: "s1",
      campaignId: "c1",
      channel: "EMAIL",
      purpose: "ANNOUNCEMENT",
      bodyText: "Tampered after approval",
      targetFilterJson: { scope: "CLASS" },
      eligibleCount: 40,
    });
    expect(snap1).not.toBe(snap2);

    expect(() =>
      assertAudienceScopeAuthorized({
        scope: "WHOLE_SCHOOL",
        canSendBulk: true,
        canSendSchoolWide: false,
      }),
    ).toThrow();
    expect(requiresCampaignApproval({ recipientCount: 150, purpose: "ANNOUNCEMENT", scope: "CLASS" })).toBe(
      true,
    );
    expect(() => assertValidCampaignTransition("DRAFT", "COMPLETED")).toThrow();
  });

  it("enforces inbox privacy, budget atomic checks, ERP guards, CSV safety, and secret-free job payloads", async () => {
    expect(() =>
      assertExternalDispatchExcludesInternalNotes({
        isInternalNote: true,
        visibility: "INTERNAL_STAFF_ONLY",
      }),
    ).toThrow();

    expect(
      evaluateInboxPrivacyExposure({ resolutionStatus: "AMBIGUOUS" }).allowStudentContextDisplay,
    ).toBe(false);

    expect(
      evaluateDirectMessageSupervision({
        senderRole: "TEACHER",
        recipientCategory: "STUDENT",
        schoolAllowsUnsupervisedTeacherStudentDm: false,
      }).allowed,
    ).toBe(false);

    expect(() =>
      assertCanPublishAnnouncement({
        isEmergency: true,
        priority: "EMERGENCY",
        canPublishAnnouncement: true,
        canSendEmergency: false,
      }),
    ).toThrow();

    expect(
      validateCommunicationAttachment({
        channel: "EMAIL",
        fileName: "payload.exe",
        mimeType: "application/pdf",
        sizeBytes: 1024,
      }).valid,
    ).toBe(false);

    const budgetOk = tryReserveCommunicationBudget({
      budget: {
        monthlyBudgetMinor: 10_000n,
        spentMinor: 9_000n,
        reservedMinor: 500n,
        dailyLimit: 500,
        dailySentCount: 10,
      },
      requestedUnits: 5,
      requestedCostMinor: 425n,
      isEmergency: false,
    });
    expect(budgetOk.approved).toBe(true);

    const budgetExhausted = tryReserveCommunicationBudget({
      budget: {
        monthlyBudgetMinor: 10_000n,
        spentMinor: 9_000n,
        reservedMinor: 800n,
        dailyLimit: 500,
        dailySentCount: 10,
      },
      requestedUnits: 5,
      requestedCostMinor: 425n,
      isEmergency: false,
    });
    expect(budgetExhausted.approved).toBe(false);

    expect(() =>
      assertErpEventSafeToNotify({
        eventType: "exam.result.published",
        isResultPublished: false,
      }),
    ).toThrow();

    expect(escapeCsvFormulaCell("=cmd|' /C calc'!A0")).toBe("'=cmd|' /C calc'!A0");
    expect(evaluateRetryPolicy({ failureClass: "AUTH_ERROR", attemptCount: 1 }).shouldRetry).toBe(false);
    expect(evaluateRetryPolicy({ failureClass: "TRANSIENT", attemptCount: 2 }).nextDelaySeconds).toBe(120);

    expect(evaluateQuietHoursWindow({
      now: new Date("2026-06-01T18:00:00Z"), // 23:30 IST
      purpose: "ANNOUNCEMENT",
      config: { timezone: "Asia/Kolkata", quietStartHour: 21, quietEndHour: 7 },
    }).allowedNow).toBe(false);

    expect(computeDeliveryMetrics([{ status: "DELIVERED" }, { status: "READ" }]).readRatePercent).toBe(50);

    expect(COMMUNICATION_JOB_NAMES.length).toBe(19);
    await expect(
      executeCommunicationBackgroundJob("communication.message.send-email", {
        schoolId: "00000000-0000-4000-8000-000000000001",
        idempotencyKey: "job-1",
        metadata: { smtpPassword: "secret" },
      }),
    ).rejects.toThrow(/SECURITY_VIOLATION/);
    await expect(executeCommunicationBackgroundJob("communication.message.send-email", {
      schoolId: "00000000-0000-4000-8000-000000000001",
      idempotencyKey: "message-send-001",
    })).rejects.toThrow(/No communication runtime handler is registered/);
  });
});
