import { beforeEach, describe, expect, it } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { computeWebhookHmacSha256 } from "@arclivo/communication/crypto";
import { assertExternalDispatchExcludesInternalNotes } from "@arclivo/communication/inbox";
import { erpModuleRegistry } from "@/features/navigation/erp-module-registry";
import { dashboardWidgetRegistry } from "@/features/dashboard-widgets/widget-registry";
import { CommunicationPortalSection } from "@/features/communication";
import { NotificationInbox } from "@/features/notifications/NotificationInbox";
import {
  acknowledgeAnnouncement,
  addConversationInternalNote,
  createOrPublishAnnouncement,
  getInboxConversationThread,
  getPlatformCommunicationOverview,
  listInboxConversations,
  processIncomingProviderWebhook,
  sendInboxConversationReply,
} from "@/server/communication/inbox-announcements.service";
import {
  enqueueCommunicationOutboxEventInTx,
  exportDeliveryReportCsv,
  processCurrentSchoolOutbox,
} from "@/server/communication/campaigns-dispatch.service";
import { connectWhatsAppAccount } from "@/server/communication/provider-adapters.service";
import { runThreeSchoolCommunicationSimulation } from "@/server/communication/demo-seed";
import DevCommunicationPlaygroundPage from "@/app/dev/communication/page";
import { buildTx, dbStore, mockState, resetMockCommDb, SCHOOL_A, SCHOOL_B } from "./db-mock";

describe("Phase 25 — Webhooks, Unified Inbox, Outbox, Platform Health & UI SSR", () => {
  beforeEach(() => {
    resetMockCommDb();
  });

  it("verifies WhatsApp HMAC webhook, prevents replay/spoofing, handles out-of-order states, and isolates internal notes", async () => {
    const appSecret = "meta-webhook-hmac-secret-test-2027";
    const verifyToken = "meta-challenge-token-1234";
    const wa = await connectWhatsAppAccount({
      wabaId: "waba_wh_1",
      phoneNumberId: "pn_wh_001",
      displayPhoneNumber: "+919800002001",
      businessName: "Sunrise Webhook Desk",
      appSecret,
      webhookVerifyToken: verifyToken,
      simulateSandbox: true,
    });

    // GET verification challenge succeeds only with valid verify token
    const challenge = await processIncomingProviderWebhook({
      provider: "META_WHATSAPP",
      endpointId: wa.webhookEndpointId,
      headers: {},
      rawBody: "",
      query: { "hub.mode": "subscribe", "hub.verify_token": verifyToken, "hub.challenge": "ch-999" },
    });
    expect(challenge.challengeResponse).toBe("ch-999");

    // Incoming webhook payload creates conversation + inbound message + 24h window
    const inboundPayload = JSON.stringify({
      entry: [
        {
          id: "waba_wh_1",
          changes: [
            {
              field: "messages",
              value: {
                metadata: { phone_number_id: "pn_wh_001" },
                messages: [
                  {
                    id: "wamid.inbound.001",
                    from: "919876543210",
                    timestamp: String(Math.floor(Date.now() / 1000)),
                    type: "text",
                    text: { body: "Please clarify fee balance." },
                  },
                ],
              },
            },
          ],
        },
      ],
    });
    const validSig = computeWebhookHmacSha256(inboundPayload, appSecret);

    // Rejects tampered HMAC signature cleanly
    await expect(
      processIncomingProviderWebhook({
        provider: "META_WHATSAPP",
        endpointId: wa.webhookEndpointId,
        headers: { "x-hub-signature-256": "sha256=badhash" },
        rawBody: inboundPayload,
      }),
    ).rejects.toThrow(/signature/i);

    const processed1 = await processIncomingProviderWebhook({
      provider: "META_WHATSAPP",
      endpointId: wa.webhookEndpointId,
      headers: { "x-hub-signature-256": validSig },
      rawBody: inboundPayload,
    });
    expect(processed1.eventsProcessed).toBe(1);

    // Replay of exact same event is idempotently ignored
    const replay = await processIncomingProviderWebhook({
      provider: "META_WHATSAPP",
      endpointId: wa.webhookEndpointId,
      headers: { "x-hub-signature-256": validSig },
      rawBody: inboundPayload,
    });
    expect(replay.eventsProcessed).toBe(0);

    // Unresolved contact hides linked student record in inbox list & thread
    const inbox = await listInboxConversations();
    expect(inbox).toHaveLength(1);
    expect(inbox[0]!.resolutionStatus).toBe("UNRESOLVED");
    expect(inbox[0]!.privacyWarning).toBeTruthy();
    expect(inbox[0]!.whatsappWindow?.windowOpen).toBe(true);

    // Adding internal note stays strictly inside ConversationNote and never writes to OutboundMessage
    const outboundBefore = dbStore.outboundMessages.size;
    await addConversationInternalNote(inbox[0]!.id, "Internal counselor follow-up: check scholarship concession.");
    expect(dbStore.outboundMessages.size).toBe(outboundBefore);

    // Explicit internal note dispatch safety throws security violation if misused
    expect(() =>
      assertExternalDispatchExcludesInternalNotes({
        isInternalNote: true,
        visibility: "INTERNAL_STAFF_ONLY",
      }),
    ).toThrow(/SECURITY_VIOLATION/);

    // Replying inside 24h window dispatches via WhatsApp sandbox and associates with conversation
    await sendInboxConversationReply({
      conversationId: inbox[0]!.id,
      channel: "WHATSAPP",
      bodyText: "Verified account statement has been updated in portal.",
    });
    const thread = await getInboxConversationThread(inbox[0]!.id);
    expect(thread.notes).toHaveLength(1);
    expect(thread.outboundMessages).toHaveLength(1);
  });

  it("blocks unsafe ERP outbox triggers, cancels scheduled reminders on verified payment, and isolates multi-tenant views", async () => {
    await connectWhatsAppAccount({
      wabaId: "waba_outbox",
      phoneNumberId: "pn_outbox",
      displayPhoneNumber: "+919800003001",
      businessName: "Sunrise Outbox WA",
      simulateSandbox: true,
    });

    const tx = buildTx(SCHOOL_A) as never;
    // Unsafe unpublished result triggers BLOCKED outbox status without sending!
    await enqueueCommunicationOutboxEventInTx(tx, {
      schoolId: SCHOOL_A,
      aggregateType: "ExamResult",
      aggregateId: "00000000-0000-4000-8000-000000000701",
      eventName: "exam.result.published",
      idempotencyKey: "unsafe-unpublished-result",
      payload: { isResultPublished: false, recipientAddress: "parent@example.com" },
    });

    // Confirmed fee payment + scheduled reminder auto-cancellation
    const cmpId = "00000000-0000-4000-8000-000000000801";
    dbStore.communicationCampaigns.set(cmpId, {
      id: cmpId,
      schoolId: SCHOOL_A,
      purpose: "FEE_REMINDER",
      status: "SCHEDULED",
    });
    dbStore.scheduledCommunications.set("sched-1", {
      id: "sched-1",
      schoolId: SCHOOL_A,
      campaignId: cmpId,
      status: "SCHEDULED",
    });

    await enqueueCommunicationOutboxEventInTx(tx, {
      schoolId: SCHOOL_A,
      aggregateType: "FeePayment",
      aggregateId: "00000000-0000-4000-8000-000000000702",
      eventName: "finance.payment.verified",
      idempotencyKey: "paid-inv-1",
      payload: {
        invoiceId: "inv-1",
        isPaymentVerified: true,
        channel: "IN_APP",
        recipientAddress: mockState.userId,
        recipientUserId: mockState.userId,
        student_name: "Aarav",
        receipt_no: "REC-001",
        currency: "INR",
        amount: "5000",
        school_name: "Sunrise",
      },
    });

    const outboxRes = await processCurrentSchoolOutbox();
    expect(outboxRes.find((r) => r.eventName === "exam.result.published")?.status).toBe("BLOCKED");
    expect(outboxRes.find((r) => r.eventName === "finance.payment.verified")?.status).toBe("PROCESSED");
    expect(dbStore.scheduledCommunications.get("sched-1")?.status).toBe("CANCELLED");

    // Cross-tenant isolation check: School B cannot see School A inbox/announcements
    await createOrPublishAnnouncement({
      title: "=FORMULA_SAFE School Holiday",
      priority: "NORMAL",
      bodyMarkdown: "School closed Monday.",
    });

    const csv = await exportDeliveryReportCsv();
    expect(csv).toContain("Channel,Purpose");

    mockState.schoolId = SCHOOL_B;
    const schoolBInbox = await listInboxConversations();
    expect(schoolBInbox).toHaveLength(0);
    mockState.schoolId = SCHOOL_A;

    // Announcement acknowledgement
    const annId = [...dbStore.schoolAnnouncements.keys()][0]!;
    await acknowledgeAnnouncement(annId);
    expect(dbStore.announcementAcknowledgements.size).toBe(1);

    // Super Admin platform aggregate view excludes private school notes/credentials
    const platformStats = await getPlatformCommunicationOverview({
      userId: mockState.userId,
      platformMembershipId: mockState.platformMembershipId,
      twoFactorVerifiedAt: new Date(),
    });
    expect(platformStats.schoolsCount).toBe(2);
    expect(JSON.stringify(platformStats)).not.toContain("Internal counselor follow-up");

    // 3-school deterministic simulation & registries
    const sim = await runThreeSchoolCommunicationSimulation();
    expect(sim.schoolsSimulated).toBe(3);
    expect(sim.builtInTemplatesLoaded).toBeGreaterThanOrEqual(40);
    expect(sim.announcementDeduplicated).toBe(true);
    expect(sim.feeRemindersPreservedForSiblings).toBe(true);
    expect(sim.whatsappWindowEnforced).toBe(true);
    expect(sim.monotonicOutOfOrderPreserved).toBe(true);

    expect(
      erpModuleRegistry.find((m) => m.key === "communication.hub")?.implementationStatus,
    ).toBe("AVAILABLE");
    expect(
      dashboardWidgetRegistry.some((w) => w.key === "communication.delivery_overview"),
    ).toBe(true);
  });

  it("renders Phase 25 SSR UI views and guards /dev/communication in production", async () => {
    const htmlHub = renderToStaticMarkup(React.createElement(CommunicationPortalSection, { mode: "HUB" }));
    const htmlSettings = renderToStaticMarkup(React.createElement(CommunicationPortalSection, { mode: "SETTINGS" }));
    const htmlInbox = renderToStaticMarkup(React.createElement(CommunicationPortalSection, { mode: "INBOX" }));
    const htmlNotifications = renderToStaticMarkup(
      React.createElement(NotificationInbox, { initialItems: [], initialUnreadCount: 0 }),
    );
    expect(htmlHub).toContain("Total Dispatched");
    expect(htmlSettings).toContain("Official WhatsApp Cloud API Connection Wizard");
    expect(htmlInbox).toContain("No inbox threads yet");
    expect(htmlNotifications).toContain("Enable Browser Push");

    const prevEnv = process.env.NODE_ENV;
    (process.env as { NODE_ENV?: string }).NODE_ENV = "production";
    try {
      await expect(DevCommunicationPlaygroundPage()).rejects.toThrow(/NEXT_NOT_FOUND/);
    } finally {
      (process.env as { NODE_ENV?: string }).NODE_ENV = prevEnv;
    }
  });
});
