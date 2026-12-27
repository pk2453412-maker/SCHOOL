import "server-only";
import {schoolNoticesForChild,schoolNoticeText} from "../workspace/parent-notices";
import { randomUUID } from "node:crypto";
import { assertCanPublishAnnouncement } from "@arclivo/communication/announcements";
import { evaluateWhatsAppWindow } from "@arclivo/communication/channels/whatsapp";
import { sha256Hex } from "@arclivo/communication/crypto";
import { evaluateRetryPolicy, resolveMonotonicDeliveryStatus } from "@arclivo/communication/delivery";
import {
  assertExternalDispatchExcludesInternalNotes,
  evaluateInboxPrivacyExposure,
} from "@arclivo/communication/inbox";
import {
  announcementInputSchema,
  inboxReplySchema,
} from "@arclivo/communication/schemas";
import type { CommChannelType } from "@arclivo/communication/types";
import { $Enums, getPrismaClient, type Prisma } from "@arclivo/database/client";
import { writePlatformAuditEvent } from "@arclivo/database/audit";
import { withTenantTransaction } from "@arclivo/database/tenant";
import {
  authorizePlatformPermissionInTransaction,
  type VerifiedPlatformActor,
} from "@arclivo/permissions/server";
import { z } from "zod";
import {
  type CommunicationTransactionScope,
  CommunicationServiceError,
  fromPrismaDeliveryStatus,
  invalidateCommunicationCaches,
  publishRealtimeCommunicationEvent,
  recordCommunicationAudit,
  runCommunicationTransaction,
  toPrismaAnnouncementPriority,
  toPrismaChannel,
  toPrismaDeliveryStatus,
  toPrismaProviderType,
} from "./communication-auth";
import { dispatchSingleOutboundInTx } from "./campaigns-dispatch.service";
import { buildRuntimeProviderFromRecord } from "./provider-adapters.service";

export async function listInboxConversations(filters?: { status?: string; channel?: CommChannelType }) {
  return runCommunicationTransaction(
    ["school.communication.inbox.view", "communication.view"],
    async (tx, scope) => {
      let whereClause: Prisma.CommunicationConversationWhereInput = {
        schoolId: scope.schoolId,
        ...(filters?.status ? { status: filters.status as $Enums.CommConversationStatus } : {}),
        ...(filters?.channel ? { channel: toPrismaChannel(filters.channel) } : {}),
      };
      if (scope.accessMode === "LINKED_GUARDIAN") {
        whereClause = {
          ...whereClause,
          linkedStudentId: { in: scope.linkedStudentIds },
        };
      } else if (scope.accessMode === "SELF_STUDENT") {
        whereClause = {
          ...whereClause,
          linkedStudentId: scope.selfStudentId ?? "__NONE__",
        };
      } else if (scope.accessMode === "TEACHER_ASSIGNED" && scope.employeeId) {
        whereClause = {
          ...whereClause,
          assignments: {
            some: { assignedEmployeeId: scope.employeeId },
          },
        };
      }

      const conversations = await tx.communicationConversation.findMany({
        where: whereClause,
        include: {
          assignments: { orderBy: { assignedAt: "desc" }, take: 1 },
          _count: { select: { inboundMessages: true, outboundMessages: true, notes: true } },
        },
        orderBy: { lastMessageAt: "desc" },
        take: 100,
      });

      return conversations.map((c) => {
        const exposure = evaluateInboxPrivacyExposure({
          resolutionStatus: c.resolutionStatus as "VERIFIED" | "UNRESOLVED" | "AMBIGUOUS" | "RESTRICTED",
        });
        return {
          ...c,
          linkedStudentId: exposure.allowStudentContextDisplay ? c.linkedStudentId : null,
          privacyWarning: exposure.warning,
          whatsappWindow:
            c.channel === "WHATSAPP"
              ? evaluateWhatsAppWindow({
                  lastInboundAt: c.windowExpiresAt
                    ? new Date(c.windowExpiresAt.getTime() - 24 * 3600 * 1000)
                    : null,
                })
              : null,
        };
      });
    },
    { requireFeatureKey: "communication", allowSuspendedSchoolReadOnly: true },
  );
}

export async function getInboxConversationThread(conversationId: string) {
  return runCommunicationTransaction(
    ["school.communication.inbox.view", "communication.view"],
    async (tx, scope) => {
      const convo = await tx.communicationConversation.findFirst({
        where: {
          id: z.uuid().parse(conversationId),
          schoolId: scope.schoolId,
          ...(scope.accessMode === "LINKED_GUARDIAN"
            ? { linkedStudentId: { in: scope.linkedStudentIds } }
            : scope.accessMode === "SELF_STUDENT"
              ? { linkedStudentId: scope.selfStudentId ?? "__NONE__" }
              : scope.accessMode === "TEACHER_ASSIGNED" && scope.employeeId
                ? { assignments: { some: { assignedEmployeeId: scope.employeeId } } }
                : {}),
        },
        include: {
          participants: true,
          assignments: { orderBy: { assignedAt: "desc" }, take: 5 },
          inboundMessages: { orderBy: { receivedAt: "asc" } },
          outboundMessages: { orderBy: { createdAt: "asc" } },
          notes: { orderBy: { createdAt: "asc" } },
        },
      });
      if (!convo) {
        throw new CommunicationServiceError("Conversation not found.", 404, "CONVERSATION_NOT_FOUND");
      }

      const exposure = evaluateInboxPrivacyExposure({
        resolutionStatus: convo.resolutionStatus as "VERIFIED" | "UNRESOLVED" | "AMBIGUOUS" | "RESTRICTED",
      });
      const canViewInternalNotes =
        scope.accessMode !== "SELF_STUDENT" && scope.accessMode !== "LINKED_GUARDIAN";

      return {
        ...convo,
        linkedStudentId: exposure.allowStudentContextDisplay ? convo.linkedStudentId : null,
        privacyExposure: exposure,
        // Strictly hide internal staff notes from non-staff contexts
        notes: canViewInternalNotes ? convo.notes : [],
        whatsappWindow:
          convo.channel === "WHATSAPP"
            ? evaluateWhatsAppWindow({
                lastInboundAt: convo.windowExpiresAt
                  ? new Date(convo.windowExpiresAt.getTime() - 24 * 3600 * 1000)
                  : null,
              })
            : null,
      };
    },
    { requireFeatureKey: "communication", allowSuspendedSchoolReadOnly: true },
  );
}

export async function sendInboxConversationReply(rawInput: unknown) {
  const input = inboxReplySchema.parse(rawInput);

  if (input.isInternalNote || input.visibility === "INTERNAL_STAFF_ONLY") {
    return addConversationInternalNote(input.conversationId, input.bodyText);
  }

  return runCommunicationTransaction(
    ["school.communication.inbox.reply", "communication.send"],
    async (tx, scope) => {
      assertExternalDispatchExcludesInternalNotes({
        isInternalNote: input.isInternalNote,
        visibility: input.visibility,
      });

      const convo = await tx.communicationConversation.findFirst({
        where: { id: input.conversationId, schoolId: scope.schoolId },
      });
      if (!convo) {
        throw new CommunicationServiceError("Conversation not found.", 404, "CONVERSATION_NOT_FOUND");
      }
      if (!convo.externalAddress) {
        throw new CommunicationServiceError(
          "Conversation does not have an external destination address.",
          400,
          "NO_EXTERNAL_DESTINATION",
        );
      }

      let templateCode: string | undefined;
      if (input.templateId) {
        const tpl = await tx.messageTemplate.findFirst({
          where: { id: input.templateId, schoolId: scope.schoolId, status: "APPROVED" },
          select: { code: true },
        });
        if (!tpl) {
          throw new CommunicationServiceError(
            "Selected template does not exist or is not approved.",
            400,
            "TEMPLATE_NOT_APPROVED",
          );
        }
        templateCode = tpl.code;
      }

      const lastInbound = convo.windowExpiresAt
        ? new Date(convo.windowExpiresAt.getTime() - 24 * 3600 * 1000)
        : null;

      const sent = await dispatchSingleOutboundInTx(tx, {
        schoolId: scope.schoolId,
        branchId: convo.branchId,
        channel: input.channel,
        purpose: "GENERAL_SUPPORT",
        recipientAddress: convo.externalAddress,
        subject: `Re: ${convo.subject}`,
        bodyText: input.bodyText,
        templateCode,
        idempotencyKey: `inbox-reply:${convo.id}:${Date.now()}`,
        createdByUserId: scope.actorId,
        conversationId: convo.id,
        lastInboundAt: lastInbound,
      });

      await tx.communicationConversation.update({
        where: { id: convo.id },
        data: { lastMessageAt: new Date(), status: "AWAITING_REPLY", unreadCount: 0 },
      });

      await publishRealtimeCommunicationEvent(scope.schoolId, {
        kind: "INBOX_MESSAGE",
        entityId: convo.id,
      });
      return sent;
    },
    { requireFeatureKey: "communication" },
  );
}

export async function addConversationInternalNote(conversationId: string, noteBody: string) {
  const cleanNote = z.string().trim().min(1).max(4000).parse(noteBody);
  return runCommunicationTransaction(
    ["school.communication.inbox.reply", "school.communication.inbox.manage", "communication.send"],
    async (tx, scope) => {
      const convo = await tx.communicationConversation.findFirst({
        where: { id: z.uuid().parse(conversationId), schoolId: scope.schoolId },
        select: { id: true },
      });
      if (!convo) {
        throw new CommunicationServiceError("Conversation not found.", 404, "CONVERSATION_NOT_FOUND");
      }
      // Strictly persisted ONLY in comm_conversation_notes; NEVER queued for external channels!
      return tx.conversationNote.create({
        data: {
          id: randomUUID(),
          schoolId: scope.schoolId,
          conversationId: convo.id,
          authorUserId: scope.actorId,
          noteBody: cleanNote,
          isInternalOnly: true,
        },
      });
    },
    { requireFeatureKey: "communication" },
  );
}

export async function assignOrUpdateConversation(
  conversationId: string,
  rawInput: unknown,
) {
  const input = z
    .object({
      assignedEmployeeId: z.uuid().optional(),
      department: z.string().trim().max(80).optional(),
      status: z
        .enum(["OPEN", "PENDING", "AWAITING_REPLY", "RESOLVED", "ARCHIVED", "SPAM_BLOCKED"])
        .optional(),
      verifyLinkedStudentId: z.uuid().optional(),
    })
    .parse(rawInput);

  return runCommunicationTransaction(
    ["school.communication.inbox.assign", "school.communication.inbox.manage", "communication.manage"],
    async (tx, scope) => {
      const convo = await tx.communicationConversation.findFirst({
        where: { id: z.uuid().parse(conversationId), schoolId: scope.schoolId },
      });
      if (!convo) {
        throw new CommunicationServiceError("Conversation not found.", 404, "CONVERSATION_NOT_FOUND");
      }

      if (input.assignedEmployeeId || input.department) {
        await tx.conversationAssignment.create({
          data: {
            id: randomUUID(),
            schoolId: scope.schoolId,
            conversationId: convo.id,
            assignedEmployeeId: input.assignedEmployeeId ?? null,
            assignedByUserId: scope.actorId,
            department: input.department ?? null,
          },
        });
      }

      return tx.communicationConversation.update({
        where: { id: convo.id },
        data: {
          ...(input.status ? { status: input.status } : {}),
          ...(input.department ? { assignedDepartment: input.department } : {}),
          ...(input.verifyLinkedStudentId
            ? { linkedStudentId: input.verifyLinkedStudentId, resolutionStatus: "VERIFIED" }
            : {}),
        },
      });
    },
    { requireFeatureKey: "communication" },
  );
}

/**
 * Unauthenticated raw-body webhook entrypoint. Resolves tenant solely from verified endpoint/account
 * binding and verifies cryptographic HMAC signature before mutating database state.
 */
export async function processIncomingProviderWebhook(input: {
  provider: "META_WHATSAPP" | "SMTP_EMAIL" | "SMS_DLT_GATEWAY";
  endpointId: string;
  headers: Record<string, string | undefined>;
  rawBody: string;
  query?: Record<string, string | undefined>;
}) {
  const prisma = getPrismaClient();
  const accountLookup = await prisma.communicationProviderAccount.findUnique({
    where: { webhookEndpointId: input.endpointId },
    select: { id: true, schoolId: true, provider: true },
  });
  if (!accountLookup || accountLookup.provider !== toPrismaProviderType(input.provider)) {
    throw new CommunicationServiceError("Webhook endpoint not registered.", 404, "ENDPOINT_NOT_FOUND");
  }

  return withTenantTransaction(prisma, { schoolId: accountLookup.schoolId }, async (tx) => {
    const account = await tx.communicationProviderAccount.findFirst({
      where: { id: accountLookup.id, schoolId: accountLookup.schoolId },
      include: { credentials: { where: { revokedAt: null } } },
    });
    if (!account) {
      throw new CommunicationServiceError("Provider account missing.", 404, "PROVIDER_NOT_FOUND");
    }

    const adapter = buildRuntimeProviderFromRecord(account);
    const verification = await adapter.verifyWebhook({
      endpointId: input.endpointId,
      headers: input.headers,
      rawBody: input.rawBody,
      query: input.query,
    });

    if (verification.challengeResponse !== undefined) {
      return { verified: true, challengeResponse: verification.challengeResponse, eventsProcessed: 0 };
    }
    if (!verification.verified) {
      throw new CommunicationServiceError(
        verification.reason ?? "Invalid webhook signature.",
        401,
        "INVALID_WEBHOOK_SIGNATURE",
      );
    }

    const parsedBody = JSON.parse(input.rawBody || "{}") as unknown;
    const normalizedEvents = adapter.normalizeEvent(parsedBody);
    const bodyHash = sha256Hex(input.rawBody);
    let eventsProcessed = 0;

    for (const evt of normalizedEvents) {
      const existingEvent = await tx.providerWebhookEvent.findUnique({
        where: {
          schoolId_providerAccountId_providerEventId: {
            schoolId: account.schoolId,
            providerAccountId: account.id,
            providerEventId: evt.providerEventId,
          },
        },
      });
      if (existingEvent) {
        continue; // Replay-safe idempotent skip
      }

      await tx.providerWebhookEvent.create({
        data: {
          id: randomUUID(),
          schoolId: account.schoolId,
          providerAccountId: account.id,
          provider: account.provider,
          providerEventId: evt.providerEventId,
          bodySha256: bodyHash,
          signatureValid: true,
          eventType: evt.eventType,
          processingStatus: "PROCESSED",
          processedAt: new Date(),
        },
      });

      if (evt.eventType === "INBOUND_MESSAGE" && evt.senderAddress) {
        const sender = evt.senderAddress.trim();
        const existingConvo = await tx.communicationConversation.findFirst({
          where: {
            schoolId: account.schoolId,
            channel: account.channel,
            externalAddress: sender,
          },
        });
        const windowExpires =
          account.channel === "WHATSAPP" ? new Date(Date.now() + 24 * 3600 * 1000) : null;

        const matchingEndpoints = await tx.contactEndpoint.findMany({
          where: { schoolId: account.schoolId, channel: account.channel, normalizedEndpoint: sender },
          take: 2,
        });
        const resolutionStatus =
          matchingEndpoints.length === 1
            ? "VERIFIED"
            : matchingEndpoints.length > 1
              ? "AMBIGUOUS"
              : "UNRESOLVED";

        const convo = existingConvo
          ? await tx.communicationConversation.update({
              where: { id: existingConvo.id },
              data: {
                lastMessageAt: new Date(),
                unreadCount: { increment: 1 },
                windowExpiresAt: windowExpires ?? existingConvo.windowExpiresAt,
                status: "OPEN",
              },
            })
          : await tx.communicationConversation.create({
              data: {
                id: randomUUID(),
                schoolId: account.schoolId,
                branchId: account.branchId,
                providerAccountId: account.id,
                channel: account.channel,
                subject: `Inbound ${account.channel} from ${sender}`,
                externalAddress: sender,
                resolutionStatus,
                status: "OPEN",
                lastMessageAt: new Date(),
                windowExpiresAt: windowExpires,
                unreadCount: 1,
              },
            });

        await tx.inboundMessage.create({
          data: {
            id: randomUUID(),
            schoolId: account.schoolId,
            providerAccountId: account.id,
            conversationId: convo.id,
            channel: account.channel,
            senderAddress: sender,
            providerMessageId: evt.providerMessageId ?? evt.providerEventId,
            bodyText: evt.textBody ?? "",
            receivedAt: new Date(evt.occurredAtIso),
          },
        });
      }

      if (
        (evt.eventType === "STATUS_UPDATE" ||
          evt.eventType === "BOUNCE" ||
          evt.eventType === "COMPLAINT") &&
        evt.providerMessageId &&
        evt.deliveryStatus
      ) {
        const msg = await tx.outboundMessage.findFirst({
          where: {
            schoolId: account.schoolId,
            providerAccountId: account.id,
            providerMessageId: evt.providerMessageId,
          },
        });
        if (msg) {
          const monotonic = resolveMonotonicDeliveryStatus(
            fromPrismaDeliveryStatus(msg.status),
            evt.deliveryStatus,
          );
          await tx.messageStatusEvent.create({
            data: {
              id: randomUUID(),
              schoolId: account.schoolId,
              outboundMessageId: msg.id,
              status: toPrismaDeliveryStatus(evt.deliveryStatus),
              rawEventType: evt.eventType,
              eventTimestamp: new Date(evt.occurredAtIso),
            },
          });
          if (monotonic.shouldUpdate) {
            await tx.outboundMessage.update({
              where: { id: msg.id },
              data: {
                status: toPrismaDeliveryStatus(monotonic.nextStatus),
                deliveredAt:
                  monotonic.nextStatus === "DELIVERED" || monotonic.nextStatus === "READ"
                    ? msg.deliveredAt ?? new Date(evt.occurredAtIso)
                    : msg.deliveredAt,
                readAt: monotonic.nextStatus === "READ" ? new Date(evt.occurredAtIso) : msg.readAt,
              },
            });
          }
          if (evt.eventType === "BOUNCE" || evt.eventType === "COMPLAINT") {
            const targetEndpoint = (evt.recipientAddress ?? msg.recipientAddress).trim().toLowerCase();
            await tx.communicationSuppression.upsert({
              where: {
                schoolId_channel_endpoint: {
                  schoolId: account.schoolId,
                  channel: account.channel,
                  endpoint: targetEndpoint,
                },
              },
              create: {
                id: randomUUID(),
                schoolId: account.schoolId,
                channel: account.channel,
                endpoint: targetEndpoint,
                reason: evt.eventType === "COMPLAINT" ? "SPAM_COMPLAINT" : "HARD_BOUNCE",
                source: "WEBHOOK_AUTO_SUPPRESS",
                isActive: true,
              },
              update: { isActive: true, clearedAt: null },
            });
          }
        }
      }

      if (evt.eventType === "TEMPLATE_UPDATE" && evt.templateName && evt.templateStatus) {
        await tx.providerTemplateMapping.updateMany({
          where: { schoolId: account.schoolId, providerAccountId: account.id, providerTemplateId: evt.templateName },
          data: {
            providerStatus: evt.templateStatus as $Enums.CommTemplateStatus,
            lastSyncedAt: new Date(),
          },
        });
      }

      eventsProcessed += 1;
    }

    return { verified: true, eventsProcessed };
  });
}

async function visibleAnnouncements(
  tx: Prisma.TransactionClient,
  scope: CommunicationTransactionScope,
  studentId?: string,
  announcementId?: string,
) {
  if (studentId) {
    const link = await tx.guardianAccountLink.findFirst({
      where: {
        schoolId: scope.schoolId,
        userId: scope.actorId,
        membershipId: scope.actorMembershipId,
        status: "ACTIVE",
      },
      select: { guardianId: true },
    });
    if (
      !link ||
      !(await tx.studentGuardianRelationship.findFirst({
        where: {
          schoolId: scope.schoolId,
          guardianId: link.guardianId,
          studentId,
          verifiedAt: { not: null },
          revokedAt: null,
          status: "ACTIVE",
          student: { archivedAt: null },
          canReceiveNotifications: true,
        },
        select: { id: true },
      }))
    )
      throw new CommunicationServiceError(
        "Notices unavailable for this child.",
        403,
        "NOTICES_DISABLED",
      );
    scope = { ...scope, accessMode: "LINKED_GUARDIAN", linkedStudentIds: [studentId] };
  }
  const now = new Date();
  const isRestrictedViewer =
    scope.accessMode === "SELF_STUDENT" || scope.accessMode === "LINKED_GUARDIAN";
  const rows = await tx.schoolAnnouncement.findMany({
    where: {
      schoolId: scope.schoolId,
      ...(announcementId ? { id: announcementId, status: "PUBLISHED" } : {}),
      ...(isRestrictedViewer
        ? {
            status: "PUBLISHED",
            AND: [
              { OR: [{ publishedAt: null }, { publishedAt: { lte: now } }] },
              { OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] },
            ],
          }
        : {}),
    },
    include: {
      audiences: true,
      acknowledgements: { where: { userId: scope.actorId }, select: { id: true } },
      _count: { select: { acknowledgements: true } },
    },
    orderBy: [{ createdAt: "desc" }],
    take: 100,
  });

  const items = rows.map(({ acknowledgements, ...row }) => ({
    ...row,
    requiresAcknowledgement: row.requiresAck,
    acknowledgedByMe: acknowledgements.length > 0,
  }));
  if (!isRestrictedViewer) {
    return items;
  }

  const studentIds =
    scope.accessMode === "SELF_STUDENT" && scope.selfStudentId
      ? [scope.selfStudentId]
      : scope.linkedStudentIds;
  const enrollments =
    studentIds.length > 0
      ? await tx.studentEnrollment.findMany({
          where: { schoolId: scope.schoolId, studentId: { in: studentIds }, status: "ACTIVE" },
          select: { branchId: true, academicSessionId: true, className: true, sectionName: true },
        })
      : [];
  const branchIds = new Set(enrollments.map((e) => e.branchId));
  const classes =
    enrollments.length > 0
      ? await tx.academicClass.findMany({
          where: {
            schoolId: scope.schoolId,
            OR: enrollments.map((e) => ({
              academicSessionId: e.academicSessionId,
              branchId: e.branchId,
              name: e.className,
            })),
          },
          select: { id: true },
        })
      : [];
  const classIds = new Set(classes.map((c) => c.id));
  const sectionNames = enrollments.map((e) => e.sectionName).filter((x): x is string => Boolean(x));
  const sections =
    classes.length > 0 && sectionNames.length > 0
      ? await tx.classSection.findMany({
          where: {
            schoolId: scope.schoolId,
            academicClassId: { in: [...classIds] },
            name: { in: sectionNames },
          },
          select: { id: true },
        })
      : [];
  const sectionIds = new Set(sections.map((s) => s.id));

  return items.filter((row) => {
    if (row.branchId && !branchIds.has(row.branchId)) {
      return false;
    }
    if (row.audiences.length === 0) return true;
    return row.audiences.some((a) => {
      const kind = a.audienceKind.toUpperCase();
      if (kind === "ALL" || kind === "ALL_SCHOOL" || kind === "SCHOOL") return true;
      if (kind === "STUDENTS" || kind === "ALL_STUDENTS") {
        return scope.accessMode === "SELF_STUDENT" || scope.accessMode === "LINKED_GUARDIAN";
      }
      if (kind === "PARENTS" || kind === "GUARDIANS") {
        return scope.accessMode === "LINKED_GUARDIAN";
      }
      if (kind === "BRANCH" && a.targetId) return branchIds.has(a.targetId);
      if (kind === "CLASS" && a.targetId) return classIds.has(a.targetId);
      if ((kind === "SECTION" || kind === "CLASS_SECTION") && a.targetId) {
        return sectionIds.has(a.targetId);
      }
      if (kind === "STUDENT" && a.targetId) return studentIds.includes(a.targetId);
      return false;
    });
  });
}

export async function listSchoolAnnouncements(studentId?: string) {
  return runCommunicationTransaction(
    ["school.communication.view", "communication.view"],
    (tx, scope) => visibleAnnouncements(tx, scope, studentId),
    {
      requireFeatureKey: "communication",
      allowSuspendedSchoolReadOnly: true,
      allowSelfStudentAccess: true,
      allowLinkedGuardianAccess: true,
      allowTeacherAssignedScope: true,
    },
  );
}

export async function guardianNoticeFeed(studentId: string) {
  return runCommunicationTransaction(
    ["school.communication.view", "communication.view"],
    async (tx, scope) => {
      const announcements = await visibleAnnouncements(tx, scope, studentId);
      const notices = await schoolNoticesForChild(tx, scope.schoolId, studentId);
      return [
        ...announcements.map(
          ({
            id,
            title,
            content,
            priority,
            createdAt,
            publishedAt,
            requiresAcknowledgement,
            acknowledgedByMe,
          }) => ({
            id,
            title,
            content,
            priority,
            createdAt,
            publishedAt,
            requiresAcknowledgement,
            acknowledgedByMe,
          }),
        ),
        ...notices.map(({ id, title, summary, content, category, priority, createdAt }) => ({
          id: "notice:" + id,
          title,
          content: schoolNoticeText(content, summary),
          category,
          priority,
          createdAt,
          publishedAt: null,
          requiresAcknowledgement: false,
          acknowledgedByMe: false,
        })),
      ].sort((a, b) => +(b.publishedAt ?? b.createdAt) - +(a.publishedAt ?? a.createdAt));
    },
    {
      requireFeatureKey: "communication",
      allowSuspendedSchoolReadOnly: true,
      allowLinkedGuardianAccess: true,
      allowTeacherAssignedScope: true,
    },
  );
}

export async function createOrPublishAnnouncement(rawInput: unknown) {
  const input = announcementInputSchema.parse(rawInput);
  const res = await runCommunicationTransaction(
    input.isEmergency
      ? ["school.communication.send_emergency"]
      : ["school.announcements.create", "school.announcements.publish", "communication.send"],
    async (tx, scope) => {
      assertCanPublishAnnouncement({
        isEmergency: input.isEmergency,
        priority: input.priority,
        canPublishAnnouncement:
          scope.hasSchoolWideAccess ||
          scope.permissions.has("school.announcements.publish") ||
          scope.permissions.has("communication.send"),
        canSendEmergency:
          scope.hasSchoolWideAccess || scope.permissions.has("school.communication.send_emergency"),
      });

      const announcementId = randomUUID();
      const created = await tx.schoolAnnouncement.create({
        data: {
          id: announcementId,
          schoolId: scope.schoolId,
          branchId: input.branchId ?? scope.activeBranchId ?? null,
          academicSessionId: scope.activeAcademicSessionId ?? null,
          title: input.title,
          content: input.bodyMarkdown,
          priority: toPrismaAnnouncementPriority(input.priority),
          requiresAck: input.requiresAcknowledgement,
          status: input.publishAtIso ? "SCHEDULED" : "PUBLISHED",
          publishedAt: input.publishAtIso ? new Date(input.publishAtIso) : new Date(),
          expiresAt: input.expiresAtIso ? new Date(input.expiresAtIso) : null,
          createdByUserId: scope.actorId,
          audiences: {
            create: input.classIds.length
              ? input.classIds.map((targetId) => ({
                  id: randomUUID(),
                  audienceKind: "CLASS",
                  targetId,
                }))
              : [
                  {
                    id: randomUUID(),
                    audienceKind: input.branchId ? "BRANCH" : "SCHOOL",
                    targetId: input.branchId ?? null,
                  },
                ],
          },
        },
      });

      await recordCommunicationAudit(tx, scope, {
        action: input.isEmergency
          ? "communication.emergency.published"
          : "communication.announcement.published",
        entityType: "SchoolAnnouncement",
        entityId: created.id,
        metadata: { priority: input.priority, isEmergency: input.isEmergency },
      });

      await publishRealtimeCommunicationEvent(scope.schoolId, {
        kind: "ANNOUNCEMENT",
        entityId: created.id,
        title: created.title,
      });

      return created;
    },
    { requireFeatureKey: "communication" },
  );
  await invalidateCommunicationCaches(res.schoolId);
  return res;
}

export async function acknowledgeAnnouncement(announcementId: string, studentId?: string) {
  return runCommunicationTransaction(
    ["school.communication.view", "communication.view"],
    async (tx, scope) => {
      const validId = z.uuid().parse(announcementId);
      const [existing] = await visibleAnnouncements(tx, scope, studentId, validId);
      if (!existing) {
        throw new CommunicationServiceError(
          "Announcement not found.",
          404,
          "ANNOUNCEMENT_NOT_FOUND",
        );
      }
      return tx.announcementAcknowledgement.upsert({
        where: {
          schoolId_announcementId_userId: {
            schoolId: scope.schoolId,
            announcementId: validId,
            userId: scope.actorId,
          },
        },
        create: {
          id: randomUUID(),
          schoolId: scope.schoolId,
          announcementId: validId,
          userId: scope.actorId,
        },
        update: {},
      });
    },
    {
      allowSelfStudentAccess: true,
      allowLinkedGuardianAccess: true,
      allowTeacherAssignedScope: true,
    },
  );
}

/**
 * Super Admin platform aggregate view: exposes aggregate counts/health/webhook volumes
 * across schools WITHOUT revealing private student/parent messages or school secrets.
 */
export async function getPlatformCommunicationOverview(actor: VerifiedPlatformActor) {
  if (!actor.platformMembershipId) {
    throw new CommunicationServiceError("Platform context required.", 403, "FORBIDDEN");
  }
  const prisma = getPrismaClient();
  const membership = await prisma.platformMembership.findFirst({
    where: { id: actor.platformMembershipId, userId: actor.userId, status: "ACTIVE" },
  });
  if (!membership) {
    throw new CommunicationServiceError("Platform membership inactive.", 403, "FORBIDDEN");
  }

  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`
      SELECT set_config('app.current_platform_membership_id', ${actor.platformMembershipId!}, true)
    `;
    const auth = await authorizePlatformPermissionInTransaction(tx, {
      actor,
      permission: "platform.operations.view",
    });
    if (!auth.allowed || auth.scope !== "PLATFORM") {
      throw new CommunicationServiceError("Platform permission denied.", 403, "FORBIDDEN");
    }

    const [schoolsCount, activeProviders, totalMessages, failedWebhooks] = await Promise.all([
      tx.school.count(),
      tx.communicationProviderAccount.groupBy({
        by: ["provider", "healthStatus"],
        _count: { _all: true },
      }),
      tx.outboundMessage.groupBy({
        by: ["channel", "status"],
        _count: { _all: true },
      }),
      tx.providerWebhookEvent.count({
        where: { signatureValid: false },
      }),
    ]);

    await writePlatformAuditEvent(
      tx,
      { actorId: actor.userId, platformMembershipId: actor.platformMembershipId! },
      {
        action: "platform.communication.viewed",
        entityType: "PlatformCommunicationOverview",
        metadata: { schoolsCount },
      },
    );

    return {
      schoolsCount,
      providerHealthSummary: activeProviders,
      aggregateMessageCounts: totalMessages,
      invalidWebhookAttempts: failedWebhooks,
      privacyGuarantee: "Platform operations exclude private school conversation contents and credentials.",
    };
  });
}

export async function runWebhookReplayCheckHelper(
  schoolId: string,
  outboundId: string,
): Promise<boolean> {
  return evaluateRetryPolicy({ failureClass: "TRANSIENT", attemptCount: 1 }).shouldRetry;
}
