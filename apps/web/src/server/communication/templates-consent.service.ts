import "server-only";
import { randomUUID } from "node:crypto";
import { assertAudienceScopeAuthorized } from "@arclivo/communication/audiences";
import { estimateBatchCostMinor } from "@arclivo/communication/billing";
import { evaluateRecipientEligibility } from "@arclivo/communication/consent";
import { isPurposeEnabledInPreferences } from "@arclivo/communication/preferences";
import { deduplicateResolvedRecipients } from "@arclivo/communication/recipients";
import { consentUpdateSchema, templateInputSchema } from "@arclivo/communication/schemas";
import {
  BUILT_IN_COMMUNICATION_TEMPLATES,
  renderSafeTemplate,
} from "@arclivo/communication/templates";
import type { CommChannelType, CommPurpose } from "@arclivo/communication/types";
import { $Enums, type Prisma } from "@arclivo/database/client";
import { z } from "zod";
import {
  CommunicationServiceError,
  fromPrismaPurpose,
  recordCommunicationAudit,
  runCommunicationTransaction,
  toPrismaChannel,
  toPrismaPurpose,
} from "./communication-auth";

export async function seedBuiltInTemplatesInTx(
  tx: Prisma.TransactionClient,
  schoolId: string,
  actorId?: string,
): Promise<number> {
  let createdCount = 0;
  for (const tpl of BUILT_IN_COMMUNICATION_TEMPLATES) {
    const existing = await tx.messageTemplate.findFirst({
      where: {
        schoolId,
        code: tpl.code,
        language: tpl.language,
        channel: toPrismaChannel(tpl.channel),
      },
      select: { id: true },
    });
    if (existing) continue;

    const templateId = randomUUID();
    const versionId = randomUUID();
    await tx.messageTemplate.create({
      data: {
        id: templateId,
        schoolId,
        code: tpl.code,
        name: tpl.name,
        purpose: toPrismaPurpose(tpl.purpose),
        channel: toPrismaChannel(tpl.channel),
        language: tpl.language,
        status: "APPROVED",
        activeVersionId: versionId,
        createdById: actorId ?? null,
        versions: {
          create: {
            id: versionId,
            versionNumber: 1,
            subjectLine: tpl.subject ?? null,
            bodyTemplate: tpl.bodyText,
            allowedVariables: tpl.variables,
            waCategory: tpl.whatsappCategory ?? null,
            status: "APPROVED",
            approvedById: actorId ?? null,
            approvedAt: new Date(),
          },
        },
      },
    });
    createdCount += 1;
  }
  return createdCount;
}

export async function listMessageTemplates(filters?: {
  channel?: CommChannelType;
  language?: string;
  status?: string;
}) {
  return runCommunicationTransaction(
    ["school.communication.view", "communication.view"],
    async (tx, scope) => {
      await seedBuiltInTemplatesInTx(tx, scope.schoolId, scope.actorId);
      const templates = await tx.messageTemplate.findMany({
        where: {
          schoolId: scope.schoolId,
          ...(filters?.channel ? { channel: toPrismaChannel(filters.channel) } : {}),
          ...(filters?.language ? { language: filters.language } : {}),
          ...(filters?.status ? { status: filters.status as $Enums.CommTemplateStatus } : {}),
        },
        include: {
          versions: { orderBy: { versionNumber: "desc" }, take: 3 },
        },
        orderBy: [{ code: "asc" }, { language: "asc" }],
      });
      return { total: templates.length, templates };
    },
    { requireFeatureKey: "communication", allowSuspendedSchoolReadOnly: true },
  );
}

export async function createOrUpdateMessageTemplate(rawInput: unknown) {
  const input = templateInputSchema.parse(rawInput);
  return runCommunicationTransaction(
    ["school.communication.templates.manage", "communication.manage"],
    async (tx, scope) => {
      const existing = await tx.messageTemplate.findFirst({
        where: {
          schoolId: scope.schoolId,
          code: input.code,
          language: input.language,
          channel: toPrismaChannel(input.channel),
        },
        include: { versions: { orderBy: { versionNumber: "desc" }, take: 1 } },
      });

      const nextVersionNum = (existing?.versions[0]?.versionNumber ?? 0) + 1;
      const versionId = randomUUID();

      if (existing) {
        const version = await tx.messageTemplateVersion.create({
          data: {
            id: versionId,
            schoolId: scope.schoolId,
            templateId: existing.id,
            versionNumber: nextVersionNum,
            subjectLine: input.subject ?? null,
            bodyTemplate: input.bodyText,
            footerText: input.footerText ?? null,
            allowedVariables: input.variables,
            waCategory: input.whatsappCategory ?? null,
            dltTemplateId: input.dltTemplateId ?? null,
            status: "PENDING_APPROVAL",
          },
        });
        await tx.messageTemplate.update({
          where: { id: existing.id },
          data: { name: input.name, purpose: toPrismaPurpose(input.purpose) },
        });
        await recordCommunicationAudit(tx, scope, {
          action: "communication.template.version_created",
          entityType: "MessageTemplateVersion",
          entityId: version.id,
          metadata: { code: input.code, versionNumber: nextVersionNum },
        });
        return { templateId: existing.id, version };
      }

      const templateId = randomUUID();
      const created = await tx.messageTemplate.create({
        data: {
          id: templateId,
          schoolId: scope.schoolId,
          code: input.code,
          name: input.name,
          purpose: toPrismaPurpose(input.purpose),
          channel: toPrismaChannel(input.channel),
          language: input.language,
          status: "PENDING_APPROVAL",
          createdById: scope.actorId,
          versions: {
            create: {
              id: versionId,
              versionNumber: 1,
              subjectLine: input.subject ?? null,
              bodyTemplate: input.bodyText,
              footerText: input.footerText ?? null,
              allowedVariables: input.variables,
              waCategory: input.whatsappCategory ?? null,
              dltTemplateId: input.dltTemplateId ?? null,
              status: "PENDING_APPROVAL",
            },
          },
        },
        include: { versions: true },
      });
      await recordCommunicationAudit(tx, scope, {
        action: "communication.template.created",
        entityType: "MessageTemplate",
        entityId: created.id,
        metadata: { code: input.code, channel: input.channel },
      });
      return {
        templateId: created.id,
        version: await tx.messageTemplateVersion.findFirst({ where: { id: versionId } }),
      };
    },
    { requireFeatureKey: "communication" },
  );
}

export async function approveMessageTemplateVersion(
  templateId: string,
  versionId: string,
  decision: "APPROVED" | "REJECTED",
) {
  return runCommunicationTransaction(
    ["school.communication.templates.approve", "communication.manage"],
    async (tx, scope) => {
      const version = await tx.messageTemplateVersion.findFirst({
        where: { id: z.uuid().parse(versionId), templateId: z.uuid().parse(templateId), schoolId: scope.schoolId },
      });
      if (!version) {
        throw new CommunicationServiceError("Template version not found.", 404, "TEMPLATE_NOT_FOUND");
      }
      const updated = await tx.messageTemplateVersion.update({
        where: { id: version.id },
        data: {
          status: decision,
          approvedById: decision === "APPROVED" ? scope.actorId : null,
          approvedAt: decision === "APPROVED" ? new Date() : null,
        },
      });
      if (decision === "APPROVED") {
        await tx.messageTemplate.update({
          where: { id: templateId },
          data: { status: "APPROVED", activeVersionId: version.id },
        });
      }
      await recordCommunicationAudit(tx, scope, {
        action: `communication.template.${decision.toLowerCase()}`,
        entityType: "MessageTemplateVersion",
        entityId: version.id,
        metadata: { templateId },
      });
      return updated;
    },
    { requireFeatureKey: "communication" },
  );
}

export async function listConsentsAndSuppressions() {
  return runCommunicationTransaction(
    ["school.communication.view", "communication.view"],
    async (tx, scope) => {
      const [consents, suppressions, endpoints] = await Promise.all([
        tx.communicationConsent.findMany({
          where: { schoolId: scope.schoolId },
          orderBy: { recordedAt: "desc" },
          take: 200,
        }),
        tx.communicationSuppression.findMany({
          where: { schoolId: scope.schoolId, isActive: true },
          orderBy: { suppressedAt: "desc" },
          take: 200,
        }),
        tx.contactEndpoint.findMany({
          where: { schoolId: scope.schoolId },
          orderBy: { createdAt: "desc" },
          take: 200,
        }),
      ]);
      return { consents, suppressions, endpoints };
    },
    { requireFeatureKey: "communication", allowSuspendedSchoolReadOnly: true },
  );
}

export async function updateContactConsent(rawInput: unknown) {
  const input = consentUpdateSchema.parse(rawInput);
  return runCommunicationTransaction(
    ["school.communication.consent.manage", "communication.manage"],
    async (tx, scope) => {
      const endpoint = await tx.contactEndpoint.findFirst({
        where: { id: input.contactEndpointId, schoolId: scope.schoolId },
      });
      if (!endpoint) {
        throw new CommunicationServiceError("Contact endpoint not found.", 404, "ENDPOINT_NOT_FOUND");
      }

      const prismaPurpose = toPrismaPurpose(input.purpose);
      const existing = await tx.communicationConsent.findFirst({
        where: {
          schoolId: scope.schoolId,
          subjectType: endpoint.ownerType,
          subjectId: endpoint.ownerId,
          channel: toPrismaChannel(input.channel),
          purpose: prismaPurpose,
        },
      });

      const previousStatus = existing?.status ?? "UNKNOWN";
      const consentRecord = existing
        ? await tx.communicationConsent.update({
            where: { id: existing.id },
            data: {
              status: input.status,
              source: input.source,
              policyVersion: input.policyVersion,
              evidenceRef: input.evidenceNote ?? null,
              withdrawnAt: input.status === "WITHDRAWN" ? new Date() : null,
              recordedByUserId: scope.actorId,
            },
          })
        : await tx.communicationConsent.create({
            data: {
              id: randomUUID(),
              schoolId: scope.schoolId,
              subjectType: endpoint.ownerType,
              subjectId: endpoint.ownerId,
              channel: toPrismaChannel(input.channel),
              purpose: prismaPurpose,
              status: input.status,
              source: input.source,
              policyVersion: input.policyVersion,
              evidenceRef: input.evidenceNote ?? null,
              withdrawnAt: input.status === "WITHDRAWN" ? new Date() : null,
              recordedByUserId: scope.actorId,
            },
          });

      await tx.consentHistory.create({
        data: {
          id: randomUUID(),
          schoolId: scope.schoolId,
          consentId: consentRecord.id,
          previousStatus,
          newStatus: input.status,
          source: input.source,
          reason: input.evidenceNote ?? null,
          actorUserId: scope.actorId,
        },
      });

      await recordCommunicationAudit(tx, scope, {
        action: "communication.consent.updated",
        entityType: "CommunicationConsent",
        entityId: consentRecord.id,
        metadata: {
          channel: input.channel,
          purpose: input.purpose,
          previousStatus,
          newStatus: input.status,
        },
      });
      return consentRecord;
    },
    { requireFeatureKey: "communication" },
  );
}

export async function addOrClearSuppression(rawInput: unknown) {
  const input = z
    .object({
      action: z.enum(["ADD", "CLEAR"]),
      suppressionId: z.uuid().optional(),
      channel: z.enum(["WHATSAPP", "EMAIL", "SMS", "WEB_PUSH", "MOBILE_PUSH", "IN_APP"]).optional(),
      endpoint: z.string().trim().min(3).max(180).optional(),
      reason: z.string().trim().min(2).max(48).default("USER_OPT_OUT"),
    })
    .parse(rawInput);

  return runCommunicationTransaction(
    ["school.communication.consent.manage", "communication.manage"],
    async (tx, scope) => {
      if (input.action === "CLEAR") {
        if (!input.suppressionId) {
          throw new CommunicationServiceError("suppressionId required.", 400, "INVALID_INPUT");
        }
        return tx.communicationSuppression.updateMany({
          where: { id: input.suppressionId, schoolId: scope.schoolId },
          data: { isActive: false, clearedAt: new Date() },
        });
      }
      if (!input.channel || !input.endpoint) {
        throw new CommunicationServiceError("channel and endpoint required.", 400, "INVALID_INPUT");
      }
      const norm = input.endpoint.trim().toLowerCase();
      return tx.communicationSuppression.upsert({
        where: {
          schoolId_channel_endpoint: {
            schoolId: scope.schoolId,
            channel: toPrismaChannel(input.channel),
            endpoint: norm,
          },
        },
        create: {
          id: randomUUID(),
          schoolId: scope.schoolId,
          channel: toPrismaChannel(input.channel),
          endpoint: norm,
          reason: input.reason,
          source: "ADMIN_PORTAL",
          isActive: true,
        },
        update: {
          isActive: true,
          reason: input.reason,
          clearedAt: null,
        },
      });
    },
    { requireFeatureKey: "communication" },
  );
}

const audiencePreviewSchema = z.object({
  scope: z
    .enum([
      "WHOLE_SCHOOL",
      "BRANCH",
      "CLASS",
      "SECTION",
      "TEACHING_GROUP",
      "DEPARTMENT",
      "TRANSPORT_ROUTE",
      "HOSTEL",
      "CUSTOM_SELECTION",
    ])
    .default("CLASS"),
  channel: z.enum(["WHATSAPP", "EMAIL", "SMS", "WEB_PUSH", "MOBILE_PUSH", "IN_APP"]),
  purpose: z.enum([
    "EMERGENCY",
    "ATTENDANCE",
    "FEE_FINANCE",
    "EXAM_RESULT",
    "LMS_HOMEWORK",
    "OPERATIONS_TRANSPORT",
    "ANNOUNCEMENT",
    "GENERAL_SUPPORT",
    "PROMOTIONAL",
  ]),
  businessEventKey: z.string().trim().max(120).default("preview"),
  branchId: z.uuid().optional(),
  classNames: z.array(z.string().trim().min(1).max(100)).default([]),
  sectionNames: z.array(z.string().trim().min(1).max(60)).default([]),
  studentIds: z.array(z.uuid()).default([]),
  employeeIds: z.array(z.uuid()).default([]),
  requiresStudentContextSplit: z.boolean().default(false),
  templateText: z.string().trim().min(1).max(4000).default("Preview notice for {{student_name}}."),
});

export async function resolveAudienceEligibilityInTx(
  tx: Prisma.TransactionClient,
  scope: {
    schoolId: string;
    hasSchoolWideAccess: boolean;
    permissions: Set<string>;
    authorizedBranchIds: string[];
    employeeId: string | null;
  },
  rawInput: unknown,
) {
  const input = audiencePreviewSchema.parse(rawInput);
  assertAudienceScopeAuthorized({
    scope: input.scope,
    canSendBulk:
      scope.hasSchoolWideAccess ||
      scope.permissions.has("school.communication.send_bulk") ||
      scope.permissions.has("communication.send"),
    canSendSchoolWide:
      scope.hasSchoolWideAccess ||
      scope.permissions.has("school.communication.send_school_wide") ||
      scope.permissions.has("communication.manage"),
    allowedBranchIds: scope.authorizedBranchIds,
    requestedBranchId: input.branchId,
  });

  const [enrollments, suppressions, consents] = await Promise.all([
    tx.studentEnrollment.findMany({
      where: {
        schoolId: scope.schoolId,
        status: "ACTIVE",
        ...(input.branchId ? { branchId: input.branchId } : {}),
        ...(input.classNames.length > 0 ? { className: { in: input.classNames } } : {}),
        ...(input.sectionNames.length > 0 ? { sectionName: { in: input.sectionNames } } : {}),
        ...(input.studentIds.length > 0 ? { studentId: { in: input.studentIds } } : {}),
      },
      include: {
        student: {
          include: {
            guardians: {
              include: { guardian: { include: { accountLinks: { where: { status: "ACTIVE" } } } } },
            },
          },
        },
      },
      take: 1500,
    }),
    tx.communicationSuppression.findMany({
      where: { schoolId: scope.schoolId, channel: toPrismaChannel(input.channel), isActive: true },
      select: { endpoint: true, reason: true },
    }),
    tx.communicationConsent.findMany({
      where: {
        schoolId: scope.schoolId,
        channel: toPrismaChannel(input.channel),
        purpose: toPrismaPurpose(input.purpose),
      },
      select: { subjectType: true, subjectId: true, status: true },
    }),
  ]);

  const suppressedMap = new Map(suppressions.map((s) => [s.endpoint.toLowerCase(), s.reason]));
  const consentMap = new Map(consents.map((c) => [`${c.subjectType}:${c.subjectId}`, c.status]));

  const candidates: Parameters<typeof deduplicateResolvedRecipients>[0] = [];
  const skippedReasons: Array<{ displayName: string; reason: string }> = [];

  for (const enrollment of enrollments) {
    const student = enrollment.student;
    if (student.status !== "ACTIVE") {
      skippedReasons.push({ displayName: student.preferredDisplayName, reason: `Student status ${student.status}` });
      continue;
    }

    for (const rel of student.guardians) {
      const guardian = rel.guardian;
      const rawAddress =
        input.channel === "EMAIL"
          ? guardian.email ?? ""
          : input.channel === "WHATSAPP" || input.channel === "SMS"
            ? guardian.phone
            : guardian.accountLinks[0]?.userId ?? "";

      const isCustodyRestricted = rel.status !== "ACTIVE" || !rel.canReceiveNotifications;
      const consentStatus =
        consentMap.get(`GUARDIAN:${guardian.id}`) ??
        (input.purpose === "PROMOTIONAL"
          ? "UNKNOWN"
          : "NOT_REQUIRED_UNDER_APPROVED_POLICY");

      const prefEnabled = isPurposeEnabledInPreferences(null, input.purpose);
      const isSuppressed = rawAddress ? suppressedMap.has(rawAddress.trim().toLowerCase()) : false;

      const decision = evaluateRecipientEligibility({
        channel: input.channel,
        purpose: input.purpose,
        consentStatus,
        isSuppressed,
        suppressionReason: suppressedMap.get(rawAddress.trim().toLowerCase()) ?? null,
        preferenceOptIn: prefEnabled,
        isCustodyRestricted,
        isVerifiedGuardianForStudent: rel.status === "ACTIVE",
        requiresStudentPrivacy: input.purpose === "FEE_FINANCE" || input.purpose === "EXAM_RESULT",
      });

      if (!decision.eligible) {
        skippedReasons.push({ displayName: guardian.fullName, reason: decision.reason });
        continue;
      }
      if (!rawAddress) {
        skippedReasons.push({
          displayName: guardian.fullName,
          reason: `Missing contact endpoint for channel ${input.channel}`,
        });
        continue;
      }

      candidates.push({
        schoolId: scope.schoolId,
        channel: input.channel,
        purpose: input.purpose,
        businessEventKey: input.businessEventKey,
        recipientUserId: guardian.accountLinks[0]?.userId,
        studentId: student.id,
        rawAddress,
        displayName: `${guardian.fullName} (Guardian of ${student.preferredDisplayName})`,
        requiresStudentContextSplit: input.requiresStudentContextSplit,
      });
    }
  }

  const deduped = deduplicateResolvedRecipients(candidates);
  const cost = estimateBatchCostMinor({
    channel: input.channel,
    purpose: input.purpose,
    recipientCount: deduped.uniqueRecipients.length,
  });

  const samplePreview = deduped.uniqueRecipients[0]
    ? renderSafeTemplate({
        templateText: input.templateText,
        variables: { student_name: deduped.uniqueRecipients[0].displayName },
      }).rendered
    : input.templateText;

  return {
    totalCandidatesEvaluated: enrollments.length,
    eligibleRecipients: deduped.uniqueRecipients,
    eligibleCount: deduped.uniqueRecipients.length,
    deduplicatedCount: deduped.skippedDuplicates,
    excludedCount: skippedReasons.length + deduped.invalidAddresses.length,
    excludedSamples: [...skippedReasons, ...deduped.invalidAddresses].slice(0, 20),
    costEstimate: cost,
    samplePreview,
  };
}

export async function previewAudienceEligibility(rawInput: unknown) {
  return runCommunicationTransaction(
    ["school.communication.view", "school.communication.send", "communication.view"],
    async (tx, scope) => resolveAudienceEligibilityInTx(tx, scope, rawInput),
    { requireFeatureKey: "communication", allowTeacherAssignedScope: true },
  );
}
