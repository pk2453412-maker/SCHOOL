import "server-only";
import { randomUUID } from "node:crypto";
import { writeAuditEvent } from "@arclivo/database/audit";
import { getPrismaClient } from "@arclivo/database/client";
import { withTenantTransaction } from "@arclivo/database/tenant";
import { z } from "zod";
import { getVerifiedSchoolActorWithSession } from "@/server/authorization-context";
import { AttendanceServiceError } from "@/server/attendance/attendance-auth";
import { markStudentDailyAttendanceBatch } from "@/server/attendance/attendance-student.service";
import { submitStudentAssignment } from "@/server/lms/lms-assignments-quizzes.service";
import {
  recordExtendedPassengerEvent,
  submitPreTripChecklist,
} from "@/server/operations/transport-extended.service";
import { recordDriverTripOperation } from "@/server/operations/driver-workflow.service";
import {
  createHostelWorkspaceRecord,
  saveHostelSession,
} from "@/server/operations/hostel-workspace.service";
import { listAndSaveExamAttendance, saveBulkMarksEntries } from "@/server/examinations/marks-results.service";
import { createOrUpdateControllerWorkspace } from "@/server/examinations/controller-workspace.service";
import { countInventoryStocktakeItem } from "@/server/operations/inventory.service";
import { createAssetWorkOrder } from "@/server/operations/assets.service";
import { mutateInventoryManagerWorkspace } from "@/server/operations/inventory-manager-workspace.service";
import { getSelfServiceHome } from "@/server/workspace/self-service.service";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export class MobileServiceError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = "MobileServiceError";
  }
}

const configQuerySchema = z.object({
  platform: z.enum(["ANDROID", "IOS"]).default("ANDROID"),
  channel: z.enum(["development", "preview", "production"]).default("production"),
});

const deviceRegisterSchema = z
  .object({
    platform: z.enum(["ANDROID", "IOS"]),
    deviceKeyId: z.string().trim().min(16).max(128),
    deviceName: z.string().trim().min(1).max(100).optional(),
    appVersion: z.string().trim().min(1).max(32).optional(),
    osVersion: z.string().trim().min(1).max(64).optional(),
  })
  .strict();

const pushRegisterSchema = z
  .object({
    platform: z.enum(["ANDROID", "IOS"]),
    provider: z.enum(["EXPO_PUSH", "FCM", "APNS"]).default("EXPO_PUSH"),
    deviceToken: z.string().trim().min(12).max(400),
    deviceKeyId: z.string().trim().min(16).max(128).optional(),
    deviceName: z.string().trim().min(1).max(100).optional(),
    appVersion: z.string().trim().min(1).max(32).optional(),
    osVersion: z.string().trim().min(1).max(64).optional(),
  })
  .strict();

const pushUnregisterSchema = z
  .object({
    deviceToken: z.string().trim().min(12).max(400).optional(),
    deviceKeyId: z.string().trim().min(16).max(128).optional(),
  })
  .strict()
  .refine((v) => Boolean(v.deviceToken || v.deviceKeyId), "A device or token identifier is required.");

const syncOperationSchema = z.discriminatedUnion("operationType", [
  z
    .object({
      localOperationId: z.string().trim().min(4).max(120),
      idempotencyKey: z.string().trim().min(8).max(120),
      operationType: z.literal("HOMEWORK_DRAFT"),
      resourceId: z.string().uuid(),
      expectedVersion: z.number().int().min(0).max(100_000),
      clientCreatedAt: z.string().datetime(),
      payload: z
        .object({
          responseText: z.string().max(30000).optional(),
          externalRefUrl: z.string().trim().url().max(1000).nullable().optional(),
          attachmentAssetIds: z.array(z.string().uuid()).max(10).default([]),
        })
        .strict(),
    })
    .strict(),
  z
    .object({
      localOperationId: z.string().trim().min(4).max(120),
      idempotencyKey: z.string().trim().min(8).max(120),
      operationType: z.literal("TEACHER_ATTENDANCE_DRAFT"),
      resourceId: z.string().trim().min(1).max(160),
      expectedVersion: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER),
      clientCreatedAt: z.string().datetime(),
      payload: z
        .object({
          branchId: z.string().uuid(),
          academicSessionId: z.string().uuid(),
          academicClassId: z.string().uuid(),
          sectionId: z.string().uuid().nullable().optional(),
          attendanceDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
          expectedRevisionToken: z.string().trim().min(1).max(64).optional(),
          records: z
            .array(
              z
                .object({
                  studentId: z.string().uuid(),
                  studentEnrollmentId: z.string().uuid(),
                  status: z.enum([
                    "NOT_MARKED",
                    "PRESENT",
                    "ABSENT",
                    "LATE",
                    "HALF_DAY",
                    "APPROVED_LEAVE",
                    "EXCUSED_ABSENCE",
                    "NOT_REQUIRED",
                  ]),
                  lateMinutes: z.number().int().min(0).max(360).default(0),
                  remarks: z.string().trim().max(400).optional(),
                })
                .strict(),
            )
            .min(1)
            .max(1500),
        })
        .strict(),
    })
    .strict(),
  z
    .object({
      localOperationId: z.string().trim().min(4).max(120),
      idempotencyKey: z.string().trim().min(8).max(120),
      operationType: z.literal("TRANSPORT_PRETRIP_DRAFT"),
      resourceId: z.string().uuid(),
      expectedVersion: z.number().int().min(0).max(100_000),
      clientCreatedAt: z.string().datetime(),
      payload: z
        .object({
          tripId: z.string().uuid(),
          mode: z.enum(["DRAFT", "SUBMIT", "FLAG_ISSUE"]).default("DRAFT"),
          clearanceRemarks: z.string().trim().max(500).nullable().optional(),
          items: z
            .array(
              z.object({
                code: z.string().trim().min(1).max(48),
                label: z.string().trim().min(2).max(160),
                mandatory: z.boolean().default(true),
                status: z.enum(["PASS", "FAIL", "NA"]),
                remarks: z.string().trim().max(300).nullable().optional(),
              }),
            )
            .min(1),
        })
        .strict(),
    })
    .strict(),
  z
    .object({
      localOperationId: z.string().trim().min(4).max(120),
      idempotencyKey: z.string().trim().min(8).max(120),
      operationType: z.literal("TRANSPORT_PASSENGER_BATCH"),
      resourceId: z.string().uuid(),
      expectedVersion: z.number().int().min(0).max(100_000),
      clientCreatedAt: z.string().datetime(),
      payload: z
        .object({
          tripId: z.string().uuid(),
          events: z
            .array(
              z.object({
                studentId: z.string().uuid(),
                stopId: z.string().uuid(),
                eventType: z.enum([
                  "BOARDED",
                  "PICKUP_ABSENT",
                  "NOT_TRAVELLING",
                  "PICKUP_CHANGED",
                  "ARRIVED_AT_SCHOOL",
                  "SCHOOL_BOARDED",
                  "AWAITING_HANDOVER",
                  "GUARDIAN_UNAVAILABLE",
                  "RETURNED_TO_SCHOOL",
                  "EXCEPTION",
                ]),
                reason: z.string().trim().max(300).nullable().optional(),
                itemKey: z.string().trim().min(8).max(128),
              }),
            )
            .min(1)
            .max(100),
        })
        .strict(),
    })
    .strict(),
  z
    .object({
      localOperationId: z.string().trim().min(4).max(120),
      idempotencyKey: z.string().trim().min(8).max(120),
      operationType: z.literal("DRIVER_OFFLINE_RECORD"),
      resourceId: z.string().uuid(),
      expectedVersion: z.number().int().min(0).max(100_000),
      clientCreatedAt: z.string().datetime(),
      payload: z
        .object({
          tripId: z.string().uuid(),
          action: z.record(z.string(), z.unknown()),
        })
        .strict(),
    })
    .strict(),
  z
    .object({
      localOperationId: z.string().trim().min(4).max(120),
      idempotencyKey: z.string().trim().min(8).max(120),
      operationType: z.literal("HOSTEL_ATTENDANCE_DRAFT"),
      resourceId: z.string().uuid(),
      expectedVersion: z.number().int().min(0).max(100_000),
      clientCreatedAt: z.string().datetime(),
      payload: z
        .object({
          hostelId: z.string().uuid(),
          date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
          session: z.enum(["MORNING", "AFTERNOON", "EVENING", "NIGHT", "STUDY", "MESS", "SPECIAL"]),
          observations: z
            .array(
              z.object({
                allocationId: z.string().uuid(),
                status: z.enum([
                  "PRESENT",
                  "ABSENT",
                  "ON_LEAVE",
                  "OUTPASS_ACTIVE",
                  "AUTHORIZED_ACTIVITY",
                  "TEMP_OUTSIDE",
                  "VERIFICATION_PENDING",
                ]),
                expectedVersion: z.number().int().min(0).default(0),
                remarks: z.string().max(300).optional(),
              }),
            )
            .min(1)
            .max(120),
        })
        .strict(),
    })
    .strict(),
  z
    .object({
      localOperationId: z.string().trim().min(4).max(120),
      idempotencyKey: z.string().trim().min(8).max(120),
      operationType: z.literal("HOSTEL_RECORD_DRAFT"),
      resourceId: z.string().uuid(),
      expectedVersion: z.number().int().min(0).max(100_000),
      clientCreatedAt: z.string().datetime(),
      payload: z
        .object({
          hostelId: z.string().uuid(),
          kind: z.enum(["INSPECTION", "HOUSEKEEPING", "MAINTENANCE", "MEAL", "HANDOVER"]),
          title: z.string().trim().min(2).max(160),
          priority: z.enum(["LOW", "NORMAL", "HIGH", "URGENT"]).default("NORMAL"),
          roomId: z.string().uuid().optional(),
          studentId: z.string().uuid().optional(),
          allocationId: z.string().uuid().optional(),
          assignedUserId: z.string().uuid().optional(),
          data: z.record(z.string(), z.unknown()).default({}),
        })
        .strict(),
    })
    .strict(),
  z
    .object({
      localOperationId: z.string().trim().min(4).max(120),
      idempotencyKey: z.string().trim().min(8).max(120),
      operationType: z.literal("EXAM_ATTENDANCE_DRAFT"),
      resourceId: z.string().uuid(),
      expectedVersion: z.number().int().min(0).max(100_000),
      clientCreatedAt: z.string().datetime(),
      payload: z
        .object({
          examinationId: z.string().uuid(),
          scheduleId: z.string().uuid(),
          records: z
            .array(
              z.object({
                studentId: z.string().uuid(),
                status: z.enum(["NOT_MARKED", "PRESENT", "ABSENT", "EXEMPTED", "DEFERRED"]),
                remarks: z.string().max(300).optional(),
              }),
            )
            .min(1)
            .max(120),
        })
        .strict(),
    })
    .strict(),
  z
    .object({
      localOperationId: z.string().trim().min(4).max(120),
      idempotencyKey: z.string().trim().min(8).max(120),
      operationType: z.literal("EXAM_MARKS_DRAFT"),
      resourceId: z.string().uuid(),
      expectedVersion: z.number().int().min(0).max(100_000),
      clientCreatedAt: z.string().datetime(),
      payload: z
        .object({
          examinationId: z.string().uuid(),
          entries: z.array(z.record(z.string(), z.unknown())).min(1).max(120),
        })
        .strict(),
    })
    .strict(),
  z
    .object({
      localOperationId: z.string().trim().min(4).max(120),
      idempotencyKey: z.string().trim().min(8).max(120),
      operationType: z.literal("EXAM_CONTROLLER_DRAFT"),
      resourceId: z.string().uuid(),
      expectedVersion: z.number().int().min(0).max(100_000),
      clientCreatedAt: z.string().datetime(),
      payload: z
        .object({
          examinationId: z.string().uuid().optional().nullable(),
          kind: z.enum(["EXAM_INCIDENT", "EXAM_TASK", "EXAM_NOTICE"]),
          title: z.string().trim().min(3).max(160),
          description: z.string().trim().min(3).max(1000).default("Offline examination field draft"),
          priority: z.enum(["LOW", "NORMAL", "HIGH", "URGENT"]).default("NORMAL"),
          data: z.record(z.string(), z.unknown()).default({}),
        })
        .strict(),
    })
    .strict(),
  z
    .object({
      localOperationId: z.string().trim().min(4).max(120),
      idempotencyKey: z.string().trim().min(8).max(120),
      operationType: z.literal("INVENTORY_COUNT_DRAFT"),
      resourceId: z.string().uuid(),
      expectedVersion: z.number().int().min(0).max(100_000),
      clientCreatedAt: z.string().datetime(),
      payload: z
        .object({
          stocktakeId: z.string().uuid(),
          lineId: z.string().uuid(),
          countedQuantity: z.string().trim().regex(/^(0|[1-9]\d{0,11})(\.\d{1,3})?$/),
          reason: z.string().trim().max(300).optional(),
        })
        .strict(),
    })
    .strict(),
  z
    .object({
      localOperationId: z.string().trim().min(4).max(120),
      idempotencyKey: z.string().trim().min(8).max(120),
      operationType: z.literal("INVENTORY_MAINTENANCE_DRAFT"),
      resourceId: z.string().uuid(),
      expectedVersion: z.number().int().min(0).max(100_000),
      clientCreatedAt: z.string().datetime(),
      payload: z
        .object({
          assetId: z.string().uuid(),
          title: z.string().trim().min(2).max(160),
          description: z.string().trim().min(3).max(800),
        })
        .strict(),
    })
    .strict(),
  z
    .object({
      localOperationId: z.string().trim().min(4).max(120),
      idempotencyKey: z.string().trim().min(8).max(120),
      operationType: z.literal("INVENTORY_MANAGER_DRAFT"),
      resourceId: z.string().uuid(),
      expectedVersion: z.number().int().min(0).max(100_000),
      clientCreatedAt: z.string().datetime(),
      payload: z
        .object({
          warehouseId: z.string().uuid().optional().nullable(),
          itemId: z.string().uuid().optional().nullable(),
          kind: z.enum(["DAMAGED_LOST", "CLASSROOM_INVENTORY", "INVENTORY_TASK"]),
          title: z.string().trim().min(3).max(160),
          description: z.string().trim().min(2).max(1500).default("Offline inventory draft"),
          priority: z.enum(["LOW", "NORMAL", "HIGH", "URGENT"]).default("NORMAL"),
          data: z.record(z.string(), z.unknown()).default({}),
        })
        .strict(),
    })
    .strict(),
]);

const syncBatchSchema = z
  .object({
    deviceKeyId: z.string().trim().min(16).max(128),
    operations: z.array(syncOperationSchema).min(1).max(25),
  })
  .strict();

const diagnosticsSchema = z
  .object({
    level: z.enum(["ERROR", "WARN", "INFO"]).default("ERROR"),
    category: z.string().trim().min(2).max(48),
    message: z.string().trim().min(2).max(400),
    appVersion: z.string().trim().min(1).max(32),
    platform: z.enum(["ANDROID", "IOS"]),
    osVersion: z.string().trim().min(1).max(64),
    correlationId: z.string().trim().max(80).optional(),
    sanitizedStack: z.string().max(1500).optional(),
  })
  .strict();

const qrVerifySchema = z
  .object({
    rawContent: z.string().trim().min(1).max(400),
    expectedKind: z
      .enum([
        "AUTO",
        "LIBRARY_COPY",
        "ASSET",
        "INVENTORY_ITEM",
        "STORAGE_LOCATION",
        "STUDENT_ID",
        "EMPLOYEE_ID",
        "VISITOR_PASS",
        "GATE_PASS",
        "ADMIT_CARD",
      ])
      .default("AUTO"),
  })
  .strict();

function sanitizeDiagnosticText(value: string): string {
  return value
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, "Bearer [REDACTED]")
    .replace(/(password|token|secret|authorization|cookie|salary|marks|cvv|pin)=[^\s&]+/gi, "$1=[REDACTED]")
    .slice(0, 1200);
}

function isValidHexColor(value: string | null | undefined): value is string {
  return typeof value === "string" && /^#[0-9A-Fa-f]{6}$/.test(value);
}

export async function getPublicMobileConfig(rawQuery?: { platform?: string | null; channel?: string | null }) {
  const query = configQuerySchema.parse({
    platform: rawQuery?.platform ?? undefined,
    channel: rawQuery?.channel ?? undefined,
  });

  let policy: {
    apiVersion: string;
    minSupportedVersion: string;
    recommendedVersion: string;
    latestBuildNumber: number;
    maintenanceEnabled: boolean;
    maintenanceMessage: string | null;
    affectedServices: unknown;
  } | null = null;

  try {
    policy = await getPrismaClient().mobileAppVersionPolicy.findUnique({
      where: {
        platform_releaseChannel: {
          platform: query.platform,
          releaseChannel: query.channel,
        },
      },
      select: {
        apiVersion: true,
        minSupportedVersion: true,
        recommendedVersion: true,
        latestBuildNumber: true,
        maintenanceEnabled: true,
        maintenanceMessage: true,
        affectedServices: true,
      },
    });
  } catch {
    policy = null;
  }

  const appOrigin = (process.env.APP_URL ?? "https://portal.school.arclivolabs.com").replace(/\/$/, "");
  const portalOrigin = (process.env.PORTAL_DOMAIN
    ? `https://${process.env.PORTAL_DOMAIN}`
    : appOrigin
  ).replace(/\/$/, "");

  return {
    platform: query.platform,
    channel: query.channel,
    supportedApiVersion: policy?.apiVersion ?? "1.0",
    minSupportedVersion: policy?.minSupportedVersion ?? "0.1.0",
    recommendedVersion: policy?.recommendedVersion ?? "0.1.0",
    latestBuildNumber: policy?.latestBuildNumber ?? 1,
    maintenance: {
      enabled: policy?.maintenanceEnabled ?? false,
      message:
        policy?.maintenanceMessage ??
        (policy?.maintenanceEnabled
          ? "Arclivo School Cloud is undergoing scheduled maintenance. Offline drafts remain preserved."
          : null),
      affectedServices: Array.isArray(policy?.affectedServices)
        ? policy.affectedServices.filter((v): v is string => typeof v === "string").slice(0, 12)
        : [],
    },
    approvedUrls: {
      portalOrigin,
      privacyPolicyUrl: `${portalOrigin}/privacy-policy`,
      supportUrl: `${portalOrigin}/help`,
      statusUrl: `${portalOrigin}/status`,
    },
    supportedLocales: ["en", "hi"] as const,
  };
}

export async function getAuthenticatedMobileBootstrap() {
  const verified = await getVerifiedSchoolActorWithSession();
  if (!verified) {
    throw new MobileServiceError("Sign in to access mobile workspaces.", 401, "UNAUTHENTICATED");
  }
  const [workspace, selfService] = await Promise.all([
    resolveSchoolWorkspaceContext({
      actor: verified.actor,
      rawSessionToken: verified.rawSessionToken,
    }),
    getSelfServiceHome(),
  ]);
  if (workspace.status !== "READY") {
    throw new MobileServiceError(workspace.message, 403, workspace.status);
  }

  const planned=!!workspace.context.planVersion;
  if(planned&&!workspace.context.enabledFeatures.includes("mobile-app")){
    throw new MobileServiceError("Mobile access is disabled for this school.",403,"MOBILE_PLAN_DISABLED");
  }
  const perms = new Set(workspace.context.permissions);
  const schoolPolicy = await withTenantTransaction(
    getPrismaClient(),
    {
      schoolId: verified.actor.schoolId!,
      actorId: verified.actor.userId,
      actorMembershipId: verified.actor.membershipId!,
    },
    async (tx) =>
      tx.mobileSchoolPolicy
        .findUnique({ where: { schoolId: verified.actor.schoolId! } })
        .catch(() => null),
  );

  const operationalRoles = {
    librarian: perms.has("library.issue") || perms.has("library.return") || perms.has("library.manage_books"),
    transport: perms.has("transport.record_attendance") || perms.has("transport.manage_trips"),
    hostel: perms.has("hostel.mark_attendance") || perms.has("hostel.manage_residents"),
    inventory: perms.has("inventory.issue") || perms.has("inventory.receive") || perms.has("inventory.stocktake"),
    reception: perms.has("visitors.view") || perms.has("visitors.create") || perms.has("visitors.update"),
  };

  const hasAdminDashboardAccess =
    perms.has("school.update") ||
    perms.has("users.view") ||
    perms.has("roles.view") ||
    perms.has("leave.approve") ||
    perms.has("attendance.approve") ||
    perms.has("admissions.review") ||
    perms.has("admissions.view") ||
    perms.has("school.admission_enquiries.view") ||
    perms.has("school.fees.collect") ||
    perms.has("fees.collect") ||
    perms.has("accounts.approve") ||
    perms.has("examinations.approve_results") ||
    perms.has("academics.assign_teachers") ||
    perms.has("school.reports.view") ||
    perms.has("school.cms.pages.manage") ||
    perms.has("school.mobile.manage");

  const availableRoles: Array<"STUDENT" | "PARENT" | "TEACHER" | "EMPLOYEE" | "ADMIN"> = [
    ...selfService.availableWorkspaces.filter((role)=>{
      if(!planned)return true;
      const keys=workspace.context.roleKeys;
      if(role==="STUDENT"||role==="PARENT")return keys.includes(role);
      if(role==="TEACHER")return keys.includes("TEACHER")||keys.includes("CLASS_TEACHER");
      return role==="EMPLOYEE"&&keys.some(key=>!["STUDENT","PARENT"].includes(key));
    }),
    ...(hasAdminDashboardAccess ? (["ADMIN"] as const) : []),
  ];

  const primaryStudent = Array.isArray(selfService.identities.student)
    ? selfService.identities.student[0] ?? null
    : null;
  const rawEmployee = selfService.identities.employee;
  const normalizedIdentities = {
    student: primaryStudent
      ? {
          id: primaryStudent.id,
          admissionNumber: primaryStudent.admission_number,
          className: primaryStudent.class_name ?? null,
          sectionName: primaryStudent.section_name ?? null,
        }
      : null,
    employee: rawEmployee
      ? {
          id: rawEmployee.id,
          employeeCode: rawEmployee.employee_number,
          designation: rawEmployee.designation ?? null,
          department: null,
          isTeacher: Boolean(rawEmployee.isTeacher),
          isClassTeacher: Boolean(rawEmployee.isClassTeacher),
        }
      : null,
    children: (selfService.identities.children ?? []).map((child, index) => ({
      id: child.id,
      fullName: child.name,
      admissionNumber: child.admission_number,
      className: child.class_name,
      sectionName: child.section_name,
      can_access_academics: Boolean(child.can_access_academics),
      can_access_attendance: Boolean(child.can_access_attendance),
      can_access_documents: Boolean(child.can_access_documents),
      can_access_fees: Boolean(child.can_access_fees),
      can_receive_notices: Boolean(child.can_receive_notifications),
      is_primary: index === 0,
    })),
  };

  return {
    user: {
      id: workspace.user.id,
      fullName: workspace.user.fullName,
      email: workspace.user.email,
      initials: workspace.user.initials,
      twoFactorVerified: workspace.user.twoFactorVerified,
      requiresTwoFactor: workspace.user.requiresTwoFactor,
      sessionId: verified.session.sessionId,
      sessionExpiresAt: verified.session.expiresAt.toISOString(),
    },
    school: {
      id: workspace.branding.schoolId,
      name: workspace.branding.schoolName,
      shortName: workspace.branding.shortName,
      code: workspace.branding.schoolCode,
      slug: workspace.branding.schoolSlug,
      status: workspace.branding.schoolStatus,
      logoUrl: workspace.branding.logoUrl,
      accentColorHex: isValidHexColor(schoolPolicy?.accentColorHex)
        ? schoolPolicy!.accentColorHex
        : null,
      darkAccentColorHex: isValidHexColor(schoolPolicy?.darkAccentColorHex)
        ? schoolPolicy!.darkAccentColorHex
        : null,
      defaultLanguage:
        schoolPolicy?.defaultLanguage === "hi" || workspace.context.locale === "hi" ? "hi" : "en",
      timezone: workspace.context.timezone,
      currency: workspace.context.currency,
    },
    branch: {
      currentBranch: workspace.currentBranch,
      authorizedBranches: workspace.authorizedBranches,
      canSwitchBranch: workspace.canSwitchBranch,
      canViewAllBranches: workspace.canViewAllBranches,
    },
    academicSession: {
      currentSession: workspace.currentSession,
      availableSessions: workspace.availableSessions,
      isHistorical: workspace.isHistoricalSessionViewing,
      isLocked: workspace.isLockedSessionViewing,
    },
    workspaces: {
      schools: workspace.availableWorkspaces,
      availableRoles,
      operationalRoles,
      identities: normalizedIdentities,
      roleNames: workspace.context.roleNames,
      roleKeys: workspace.context.roleKeys,
    },
    capabilities: {
      permissions: workspace.context.permissions,
      scopedPermissions: workspace.context.scopedPermissions,
      enabledFeatures: workspace.context.enabledFeatures,
      policyVersion: workspace.context.policyVersion,
      planVersion: workspace.context.planVersion,
      mobilePolicy: {
        biometricLockAllowed: schoolPolicy?.biometricLockAllowed ?? true,
        offlineDraftsEnabled: schoolPolicy?.offlineDraftsEnabled ?? true,
        lowBandwidthDefault: schoolPolicy?.lowBandwidthDefault ?? false,
        pushNotificationsEnabled: schoolPolicy?.pushNotificationsEnabled ?? true,
      },
    },
    unreadNotificationCount: workspace.unreadNotificationCount,
  };
}

export async function registerMobileDeviceContext(rawInput: unknown) {
  const input = deviceRegisterSchema.parse(rawInput);
  const verified = await getVerifiedSchoolActorWithSession();
  if (!verified) {
    throw new MobileServiceError("Authentication required.", 401, "UNAUTHENTICATED");
  }
  // Login already registered the device through the auth resolver. The tenant
  // connection can audit this binding, but cannot own or reassign auth devices.
  const { deviceId, deviceKeyId, deviceType } = verified.session;
  if (!deviceId || deviceKeyId !== input.deviceKeyId || deviceType !== input.platform) {
    throw new MobileServiceError("Device does not match this session.", 403, "DEVICE_MISMATCH");
  }
  const scope = {
    schoolId: verified.actor.schoolId!,
    actorId: verified.actor.userId,
    actorMembershipId: verified.actor.membershipId!,
  };
  await withTenantTransaction(getPrismaClient(), scope, async (tx) => {
    await writeAuditEvent(tx, scope, {
      action: "mobile.device.registered",
      entityType: "AuthDevice",
      entityId: deviceId,
      metadata: {
        platform: deviceType,
        appVersion: input.appVersion ?? "unknown",
        osVersion: input.osVersion ?? "unknown",
      },
    });
  });
  return {
    deviceId,
    deviceKeyId,
    platform: deviceType,
    deviceName: input.deviceName ?? `${deviceType} Device`,
    lastSeenAt: new Date().toISOString(),
  };
}

export async function registerMobilePushToken(rawInput: unknown) {
  const input = pushRegisterSchema.parse(rawInput);
  const verified = await getVerifiedSchoolActorWithSession();
  if (!verified) {
    throw new MobileServiceError("Authentication required.", 401, "UNAUTHENTICATED");
  }
  const now = new Date();
  return withTenantTransaction(
    getPrismaClient(),
    {
      schoolId: verified.actor.schoolId!,
      actorId: verified.actor.userId,
      actorMembershipId: verified.actor.membershipId!,
    },
    async (tx) => {
      const existing = await tx.mobileDeviceRegistration.findUnique({
        where: {
          schoolId_platform_deviceToken: {
            schoolId: verified.actor.schoolId!,
            platform: input.platform,
            deviceToken: input.deviceToken,
          },
        },
      });

      const saved = existing
        ? await tx.mobileDeviceRegistration.update({
            where: { id: existing.id },
            data: {
              userId: verified.actor.userId,
              membershipId: verified.actor.membershipId!,
              deviceKeyId: input.deviceKeyId ?? existing.deviceKeyId,
              provider: input.provider,
              deviceName: input.deviceName ?? existing.deviceName,
              appVersion: input.appVersion ?? existing.appVersion,
              osVersion: input.osVersion ?? existing.osVersion,
              isActive: true,
              revokedAt: null,
              lastSeenAt: now,
            },
            select: { id: true, platform: true, provider: true, isActive: true },
          })
        : await tx.mobileDeviceRegistration.create({
            data: {
              id: randomUUID(),
              schoolId: verified.actor.schoolId!,
              userId: verified.actor.userId,
              membershipId: verified.actor.membershipId!,
              deviceKeyId: input.deviceKeyId ?? null,
              platform: input.platform,
              provider: input.provider,
              deviceToken: input.deviceToken,
              deviceName: input.deviceName ?? null,
              appVersion: input.appVersion ?? null,
              osVersion: input.osVersion ?? null,
              isActive: true,
              lastSeenAt: now,
            },
            select: { id: true, platform: true, provider: true, isActive: true },
          });

      await writeAuditEvent(
        tx,
        {
          schoolId: verified.actor.schoolId!,
          actorId: verified.actor.userId,
          actorMembershipId: verified.actor.membershipId!,
        },
        {
          action: "mobile.push.registered",
          entityType: "MobileDeviceRegistration",
          entityId: saved.id,
          metadata: { platform: saved.platform, provider: saved.provider },
        },
      );
      return saved;
    },
  );
}

export async function unregisterMobilePushToken(rawInput: unknown) {
  const input = pushUnregisterSchema.parse(rawInput);
  const verified = await getVerifiedSchoolActorWithSession();
  if (!verified) {
    throw new MobileServiceError("Authentication required.", 401, "UNAUTHENTICATED");
  }
  const now = new Date();
  return withTenantTransaction(
    getPrismaClient(),
    {
      schoolId: verified.actor.schoolId!,
      actorId: verified.actor.userId,
      actorMembershipId: verified.actor.membershipId!,
    },
    async (tx) => {
      const updated = await tx.mobileDeviceRegistration.updateMany({
        where: {
          schoolId: verified.actor.schoolId!,
          userId: verified.actor.userId,
          isActive: true,
          ...(input.deviceToken ? { deviceToken: input.deviceToken } : {}),
          ...(input.deviceKeyId ? { deviceKeyId: input.deviceKeyId } : {}),
        },
        data: { isActive: false, revokedAt: now },
      });
      return { revokedCount: updated.count };
    },
  );
}

export async function revokeMobileDeviceContext(rawInput: unknown) {
  const input = z
    .object({
      deviceKeyId: z.string().trim().min(16).max(128).optional(),
      revokePushTokens: z.boolean().default(true),
    })
    .strict()
    .parse(rawInput);
  const verified = await getVerifiedSchoolActorWithSession();
  if (!verified) {
    throw new MobileServiceError("Authentication required.", 401, "UNAUTHENTICATED");
  }
  const now = new Date();
  return withTenantTransaction(
    getPrismaClient(),
    {
      schoolId: verified.actor.schoolId!,
      actorId: verified.actor.userId,
      actorMembershipId: verified.actor.membershipId!,
    },
    async (tx) => {
      const targetDeviceKeyId = input.deviceKeyId ?? verified.session.deviceKeyId;
      let revokedTokens = 0;
      if (input.revokePushTokens && targetDeviceKeyId) {
        const pushRes = await tx.mobileDeviceRegistration.updateMany({
          where: {
            schoolId: verified.actor.schoolId!,
            userId: verified.actor.userId,
            deviceKeyId: targetDeviceKeyId,
            isActive: true,
          },
          data: { isActive: false, revokedAt: now },
        });
        revokedTokens = pushRes.count;
      }
      const sessionsRes = await tx.authSession.updateMany({
        where: {
          schoolId: verified.actor.schoolId!,
          userId: verified.actor.userId,
          revokedAt: null,
          ...(verified.session.deviceId ? { deviceId: verified.session.deviceId } : { id: verified.session.sessionId }),
        },
        data: { revokedAt: now, revocationReason: "mobile_device_revoked" },
      });
      return { revokedSessions: sessionsRes.count, revokedPushTokens: revokedTokens };
    },
  );
}

export async function processMobileOfflineSync(rawInput: unknown) {
  const input = syncBatchSchema.parse(rawInput);
  const verified = await getVerifiedSchoolActorWithSession();
  if (!verified) {
    throw new MobileServiceError("Authentication required.", 401, "UNAUTHENTICATED");
  }

  const schoolId = verified.actor.schoolId!;
  const userId = verified.actor.userId;
  const membershipId = verified.actor.membershipId!;

  const schoolPolicy = await withTenantTransaction(
    getPrismaClient(),
    { schoolId, actorId: userId, actorMembershipId: membershipId },
    async (tx) => tx.mobileSchoolPolicy.findUnique({ where: { schoolId } }).catch(() => null),
  );
  if (schoolPolicy && !schoolPolicy.offlineDraftsEnabled) {
    throw new MobileServiceError(
      "Offline draft synchronization is disabled by school mobile policy.",
      403,
      "OFFLINE_SYNC_DISABLED",
    );
  }

  const results: Array<{
    localOperationId: string;
    idempotencyKey: string;
    status: "SYNCED" | "CONFLICT" | "REJECTED";
    serverVersion: number | null;
    code?: string;
    message?: string;
    conflictReason?: string;
    rejectedReason?: string;
    syncedAt?: string;
  }> = [];

  for (const op of input.operations) {
    const existing = await withTenantTransaction(
      getPrismaClient(),
      { schoolId, actorId: userId, actorMembershipId: membershipId },
      async (tx) =>
        tx.mobileSyncOperation.findUnique({
          where: { schoolId_userId_idempotencyKey: { schoolId, userId, idempotencyKey: op.idempotencyKey } },
        }),
    );
    if (existing && existing.status === "SYNCED") {
      results.push({
        localOperationId: op.localOperationId,
        idempotencyKey: op.idempotencyKey,
        status: "SYNCED",
        serverVersion: existing.serverVersion,
        syncedAt: existing.syncedAt?.toISOString() ?? new Date().toISOString(),
      });
      continue;
    }

    if (op.operationType === "HOMEWORK_DRAFT") {
      try {
        const studentLink = await withTenantTransaction(
          getPrismaClient(),
          { schoolId, actorId: userId, actorMembershipId: membershipId },
          async (tx) =>
            tx.studentAccountLink.findFirst({
              where: { schoolId, userId, membershipId, status: "ACTIVE" },
              select: { studentId: true },
            }),
        );
        if (!studentLink) {
          throw new MobileServiceError("Student link is required.", 403, "STUDENT_LINK_REQUIRED");
        }

        const currentSub = await withTenantTransaction(
          getPrismaClient(),
          { schoolId, actorId: userId, actorMembershipId: membershipId },
          async (tx) =>
            tx.assignmentSubmission.findFirst({
              where: { schoolId, assignmentId: op.resourceId, studentId: studentLink.studentId },
              select: { revisionNumber: true, status: true },
            }),
        );

        const currentVersion = currentSub?.revisionNumber ?? 0;
        if (currentVersion > op.expectedVersion || (currentSub && currentSub.status === "SUBMITTED")) {
          await withTenantTransaction(
            getPrismaClient(),
            { schoolId, actorId: userId, actorMembershipId: membershipId },
            async (tx) => {
              await tx.mobileSyncOperation.upsert({
                where: { schoolId_userId_idempotencyKey: { schoolId, userId, idempotencyKey: op.idempotencyKey } },
                create: {
                  id: randomUUID(),
                  schoolId,
                  userId,
                  membershipId,
                  deviceKeyId: input.deviceKeyId,
                  localOperationId: op.localOperationId,
                  idempotencyKey: op.idempotencyKey,
                  operationType: op.operationType,
                  resourceType: "assignment_submission",
                  resourceId: op.resourceId,
                  expectedVersion: op.expectedVersion,
                  serverVersion: currentVersion,
                  status: "CONFLICT",
                  errorCode: "VERSION_CONFLICT",
                  errorMessage: "A newer submission revision exists on the server.",
                  clientCreatedAt: new Date(op.clientCreatedAt),
                },
                update: {
                  status: "CONFLICT",
                  serverVersion: currentVersion,
                  errorCode: "VERSION_CONFLICT",
                  errorMessage: "A newer submission revision exists on the server.",
                },
              });
            },
          );
          results.push({
            localOperationId: op.localOperationId,
            idempotencyKey: op.idempotencyKey,
            status: "CONFLICT",
            serverVersion: currentVersion,
            code: "VERSION_CONFLICT",
            message: "Server submission is newer or already submitted.",
            conflictReason: "Server submission is newer or already submitted.",
          });
          continue;
        }

        const saved = await submitStudentAssignment(op.resourceId, {
          submissionIdempotencyKey: op.idempotencyKey,
          action: "SAVE_DRAFT",
          responseText: op.payload.responseText,
          externalRefUrl: op.payload.externalRefUrl,
          attachmentAssetIds: op.payload.attachmentAssetIds,
        });

        await withTenantTransaction(
          getPrismaClient(),
          { schoolId, actorId: userId, actorMembershipId: membershipId },
          async (tx) => {
            await tx.mobileSyncOperation.upsert({
              where: { schoolId_userId_idempotencyKey: { schoolId, userId, idempotencyKey: op.idempotencyKey } },
              create: {
                id: randomUUID(),
                schoolId,
                userId,
                membershipId,
                deviceKeyId: input.deviceKeyId,
                localOperationId: op.localOperationId,
                idempotencyKey: op.idempotencyKey,
                operationType: op.operationType,
                resourceType: "assignment_submission",
                resourceId: op.resourceId,
                expectedVersion: op.expectedVersion,
                serverVersion: saved.revisionNumber,
                status: "SYNCED",
                clientCreatedAt: new Date(op.clientCreatedAt),
                syncedAt: new Date(),
              },
              update: {
                status: "SYNCED",
                serverVersion: saved.revisionNumber,
                syncedAt: new Date(),
                errorCode: null,
                errorMessage: null,
              },
            });
          },
        );
        results.push({
          localOperationId: op.localOperationId,
          idempotencyKey: op.idempotencyKey,
          status: "SYNCED",
          serverVersion: saved.revisionNumber,
          syncedAt: new Date().toISOString(),
        });
      } catch (err) {
        const message = err instanceof Error ? err.message : "Failed to sync homework draft.";
        results.push({
          localOperationId: op.localOperationId,
          idempotencyKey: op.idempotencyKey,
          status: "REJECTED",
          serverVersion: null,
          code: "SYNC_REJECTED",
          message,
          rejectedReason: message,
        });
      }
      continue;
    }

    if (op.operationType === "TEACHER_ATTENDANCE_DRAFT") {
      const toInt4Version = (val: number | null | undefined): number | null => {
        if (val === null || val === undefined || !Number.isFinite(val)) return null;
        if (val > 2_000_000_000) return Math.floor(val / 1000);
        return Math.max(0, Math.floor(val));
      };
      const dbExpectedVersion = toInt4Version(op.expectedVersion) ?? 0;

      try {
        const existingSession = await withTenantTransaction(
          getPrismaClient(),
          { schoolId, actorId: userId, actorMembershipId: membershipId },
          async (tx) =>
            tx.studentAttendanceSession.findFirst({
              where: {
                schoolId,
                branchId: op.payload.branchId,
                academicSessionId: op.payload.academicSessionId,
                academicClassId: op.payload.academicClassId,
                sectionId: op.payload.sectionId ?? null,
                attendanceDate: new Date(`${op.payload.attendanceDate}T00:00:00.000Z`),
                recordingMode: "DAILY",
              },
              select: { id: true, submissionState: true, updatedAt: true },
            }),
        );
        if (
          existingSession &&
          existingSession.submissionState !== "DRAFT" &&
          existingSession.submissionState !== "REOPENED"
        ) {
          const srvMs = existingSession.updatedAt.getTime();
          await withTenantTransaction(
            getPrismaClient(),
            { schoolId, actorId: userId, actorMembershipId: membershipId },
            async (tx) => {
              await tx.mobileSyncOperation.upsert({
                where: { schoolId_userId_idempotencyKey: { schoolId, userId, idempotencyKey: op.idempotencyKey } },
                create: {
                  id: randomUUID(),
                  schoolId,
                  userId,
                  membershipId,
                  deviceKeyId: input.deviceKeyId,
                  localOperationId: op.localOperationId,
                  idempotencyKey: op.idempotencyKey,
                  operationType: op.operationType,
                  resourceType: "student_attendance_session",
                  resourceId: op.resourceId.slice(0, 120),
                  expectedVersion: dbExpectedVersion,
                  serverVersion: toInt4Version(srvMs),
                  status: "CONFLICT",
                  errorCode: "ATTENDANCE_ALREADY_SUBMITTED",
                  errorMessage: `Attendance register is already ${existingSession.submissionState}.`,
                  clientCreatedAt: new Date(op.clientCreatedAt),
                },
                update: {
                  status: "CONFLICT",
                  serverVersion: toInt4Version(srvMs),
                  errorCode: "ATTENDANCE_ALREADY_SUBMITTED",
                  errorMessage: `Attendance register is already ${existingSession.submissionState}.`,
                },
              });
            },
          );
          results.push({
            localOperationId: op.localOperationId,
            idempotencyKey: op.idempotencyKey,
            status: "CONFLICT",
            serverVersion: srvMs,
            code: "ATTENDANCE_ALREADY_SUBMITTED",
            message: `Attendance register is already ${existingSession.submissionState} and cannot be overwritten by an offline draft.`,
            conflictReason: `Attendance register is already ${existingSession.submissionState} and cannot be overwritten by an offline draft.`,
          });
          continue;
        }

        const saved = await markStudentDailyAttendanceBatch({
          branchId: op.payload.branchId,
          academicSessionId: op.payload.academicSessionId,
          academicClassId: op.payload.academicClassId,
          sectionId: op.payload.sectionId ?? null,
          attendanceDate: op.payload.attendanceDate,
          source: "OFFLINE_SYNC",
          submitImmediately: false,
          expectedVersion: op.expectedVersion,
          expectedRevisionToken: op.payload.expectedRevisionToken,
          records: op.payload.records.map((r) => ({
            studentId: r.studentId,
            studentEnrollmentId: r.studentEnrollmentId,
            status: r.status,
            lateMinutes: r.lateMinutes ?? 0,
            remarks: r.remarks,
          })),
        });

        const nextServerMs = saved.session.updatedAt.getTime();
        await withTenantTransaction(
          getPrismaClient(),
          { schoolId, actorId: userId, actorMembershipId: membershipId },
          async (tx) => {
            await tx.mobileSyncOperation.upsert({
              where: { schoolId_userId_idempotencyKey: { schoolId, userId, idempotencyKey: op.idempotencyKey } },
              create: {
                id: randomUUID(),
                schoolId,
                userId,
                membershipId,
                deviceKeyId: input.deviceKeyId,
                localOperationId: op.localOperationId,
                idempotencyKey: op.idempotencyKey,
                operationType: op.operationType,
                resourceType: "student_attendance_session",
                resourceId: op.resourceId.slice(0, 120),
                expectedVersion: dbExpectedVersion,
                serverVersion: toInt4Version(nextServerMs),
                status: "SYNCED",
                clientCreatedAt: new Date(op.clientCreatedAt),
                syncedAt: new Date(),
              },
              update: {
                status: "SYNCED",
                serverVersion: toInt4Version(nextServerMs),
                syncedAt: new Date(),
              },
            });
          },
        );
        results.push({
          localOperationId: op.localOperationId,
          idempotencyKey: op.idempotencyKey,
          status: "SYNCED",
          serverVersion: nextServerMs,
          syncedAt: new Date().toISOString(),
        });
      } catch (err) {
        if (
          err instanceof AttendanceServiceError &&
          (err.code === "VERSION_CONFLICT" ||
            err.code === "SESSION_FINALIZED" ||
            err.code === "SESSION_ALREADY_SUBMITTED")
        ) {
          const srvMs =
            typeof (err.details as { serverVersion?: number } | undefined)?.serverVersion === "number"
              ? (err.details as { serverVersion: number }).serverVersion
              : null;
          results.push({
            localOperationId: op.localOperationId,
            idempotencyKey: op.idempotencyKey,
            status: "CONFLICT",
            serverVersion: srvMs,
            code: err.code,
            message: err.message,
            conflictReason: err.message,
          });
        } else {
          const message = err instanceof Error ? err.message : "Failed to sync attendance draft.";
          const errCode = err instanceof AttendanceServiceError ? err.code : "SYNC_REJECTED";
          await withTenantTransaction(
            getPrismaClient(),
            { schoolId, actorId: userId, actorMembershipId: membershipId },
            async (tx) => {
              await tx.mobileSyncOperation.upsert({
                where: { schoolId_userId_idempotencyKey: { schoolId, userId, idempotencyKey: op.idempotencyKey } },
                create: {
                  id: randomUUID(),
                  schoolId,
                  userId,
                  membershipId,
                  deviceKeyId: input.deviceKeyId,
                  localOperationId: op.localOperationId,
                  idempotencyKey: op.idempotencyKey,
                  operationType: op.operationType,
                  resourceType: "student_attendance_session",
                  resourceId: op.resourceId.slice(0, 120),
                  expectedVersion: dbExpectedVersion,
                  serverVersion: null,
                  status: "REJECTED",
                  errorCode: errCode,
                  errorMessage: message.slice(0, 480),
                  clientCreatedAt: new Date(op.clientCreatedAt),
                },
                update: {
                  status: "REJECTED",
                  errorCode: errCode,
                  errorMessage: message.slice(0, 480),
                },
              });
            },
          ).catch(() => undefined);
          results.push({
            localOperationId: op.localOperationId,
            idempotencyKey: op.idempotencyKey,
            status: "REJECTED",
            serverVersion: null,
            code: errCode,
            message,
            rejectedReason: message,
          });
        }
      }
      continue;
    }

    if (op.operationType === "TRANSPORT_PRETRIP_DRAFT") {
      try {
        await submitPreTripChecklist({
          tripId: op.payload.tripId,
          items: op.payload.items,
          mode: op.payload.mode,
          clearanceRemarks: op.payload.clearanceRemarks ?? null,
          idempotencyKey: op.idempotencyKey,
        });
        await withTenantTransaction(
          getPrismaClient(),
          { schoolId, actorId: userId, actorMembershipId: membershipId },
          async (tx) => {
            await tx.mobileSyncOperation.upsert({
              where: { schoolId_userId_idempotencyKey: { schoolId, userId, idempotencyKey: op.idempotencyKey } },
              create: {
                id: randomUUID(),
                schoolId,
                userId,
                membershipId,
                deviceKeyId: input.deviceKeyId,
                localOperationId: op.localOperationId,
                idempotencyKey: op.idempotencyKey,
                operationType: op.operationType,
                resourceType: "transport_pre_trip_checklist",
                resourceId: op.resourceId,
                expectedVersion: op.expectedVersion,
                serverVersion: op.expectedVersion + 1,
                status: "SYNCED",
                clientCreatedAt: new Date(op.clientCreatedAt),
                syncedAt: new Date(),
              },
              update: { status: "SYNCED", serverVersion: op.expectedVersion + 1, syncedAt: new Date() },
            });
          },
        );
        results.push({
          localOperationId: op.localOperationId,
          idempotencyKey: op.idempotencyKey,
          status: "SYNCED",
          serverVersion: op.expectedVersion + 1,
          syncedAt: new Date().toISOString(),
        });
      } catch (err) {
        const message = err instanceof Error ? err.message : "Failed to sync transport pre-trip draft.";
        results.push({
          localOperationId: op.localOperationId,
          idempotencyKey: op.idempotencyKey,
          status: "REJECTED",
          serverVersion: null,
          code: "SYNC_REJECTED",
          message,
          rejectedReason: message,
        });
      }
      continue;
    }

    if (op.operationType === "TRANSPORT_PASSENGER_BATCH") {
      try {
        for (const ev of op.payload.events) {
          await recordExtendedPassengerEvent(op.payload.tripId, {
            studentId: ev.studentId,
            stopId: ev.stopId,
            eventType: ev.eventType,
            reason: ev.reason ?? null,
            sourceMethod: "MANUAL",
            idempotencyKey: ev.itemKey,
          });
        }
        await withTenantTransaction(
          getPrismaClient(),
          { schoolId, actorId: userId, actorMembershipId: membershipId },
          async (tx) => {
            await tx.mobileSyncOperation.upsert({
              where: { schoolId_userId_idempotencyKey: { schoolId, userId, idempotencyKey: op.idempotencyKey } },
              create: {
                id: randomUUID(),
                schoolId,
                userId,
                membershipId,
                deviceKeyId: input.deviceKeyId,
                localOperationId: op.localOperationId,
                idempotencyKey: op.idempotencyKey,
                operationType: op.operationType,
                resourceType: "transport_trip_events",
                resourceId: op.resourceId,
                expectedVersion: op.expectedVersion,
                serverVersion: op.expectedVersion + 1,
                status: "SYNCED",
                clientCreatedAt: new Date(op.clientCreatedAt),
                syncedAt: new Date(),
              },
              update: { status: "SYNCED", serverVersion: op.expectedVersion + 1, syncedAt: new Date() },
            });
          },
        );
        results.push({
          localOperationId: op.localOperationId,
          idempotencyKey: op.idempotencyKey,
          status: "SYNCED",
          serverVersion: op.expectedVersion + 1,
          syncedAt: new Date().toISOString(),
        });
      } catch (err) {
        const message = err instanceof Error ? err.message : "Failed to sync offline transport attendance.";
        results.push({
          localOperationId: op.localOperationId,
          idempotencyKey: op.idempotencyKey,
          status: "CONFLICT",
          serverVersion: null,
          code: "TRANSPORT_SYNC_CONFLICT",
          message,
          conflictReason: message,
        });
      }
      continue;
    }

    if (op.operationType === "DRIVER_OFFLINE_RECORD") {
      try {
        await recordDriverTripOperation(op.payload.tripId, op.payload.action);
        await withTenantTransaction(
          getPrismaClient(),
          { schoolId, actorId: userId, actorMembershipId: membershipId },
          async (tx) => {
            await tx.mobileSyncOperation.upsert({
              where: { schoolId_userId_idempotencyKey: { schoolId, userId, idempotencyKey: op.idempotencyKey } },
              create: {
                id: randomUUID(),
                schoolId,
                userId,
                membershipId,
                deviceKeyId: input.deviceKeyId,
                localOperationId: op.localOperationId,
                idempotencyKey: op.idempotencyKey,
                operationType: op.operationType,
                resourceType: "driver_trip_records",
                resourceId: op.resourceId,
                expectedVersion: op.expectedVersion,
                serverVersion: op.expectedVersion + 1,
                status: "SYNCED",
                clientCreatedAt: new Date(op.clientCreatedAt),
                syncedAt: new Date(),
              },
              update: { status: "SYNCED", serverVersion: op.expectedVersion + 1, syncedAt: new Date() },
            });
          },
        );
        results.push({
          localOperationId: op.localOperationId,
          idempotencyKey: op.idempotencyKey,
          status: "SYNCED",
          serverVersion: op.expectedVersion + 1,
          syncedAt: new Date().toISOString(),
        });
      } catch (err) {
        const message = err instanceof Error ? err.message : "Failed to sync offline driver record.";
        results.push({
          localOperationId: op.localOperationId,
          idempotencyKey: op.idempotencyKey,
          status: "CONFLICT",
          serverVersion: null,
          code: "DRIVER_SYNC_CONFLICT",
          message,
          conflictReason: message,
        });
      }
      continue;
    }

    if (op.operationType === "HOSTEL_ATTENDANCE_DRAFT") {
      try {
        await saveHostelSession({
          hostelId: op.payload.hostelId,
          date: op.payload.date,
          session: op.payload.session,
          observations: op.payload.observations,
          idempotencyKey: op.idempotencyKey,
        });
        await withTenantTransaction(
          getPrismaClient(),
          { schoolId, actorId: userId, actorMembershipId: membershipId },
          async (tx) => {
            await tx.mobileSyncOperation.upsert({
              where: {
                schoolId_userId_idempotencyKey: { schoolId, userId, idempotencyKey: op.idempotencyKey },
              },
              create: {
                id: randomUUID(),
                schoolId,
                userId,
                membershipId,
                deviceKeyId: input.deviceKeyId,
                localOperationId: op.localOperationId,
                idempotencyKey: op.idempotencyKey,
                operationType: op.operationType,
                resourceType: "hostel_session_observations",
                resourceId: op.resourceId,
                expectedVersion: op.expectedVersion,
                serverVersion: op.expectedVersion + 1,
                status: "SYNCED",
                clientCreatedAt: new Date(op.clientCreatedAt),
                syncedAt: new Date(),
              },
              update: { status: "SYNCED", serverVersion: op.expectedVersion + 1, syncedAt: new Date() },
            });
          },
        );
        results.push({
          localOperationId: op.localOperationId,
          idempotencyKey: op.idempotencyKey,
          status: "SYNCED",
          serverVersion: op.expectedVersion + 1,
          syncedAt: new Date().toISOString(),
        });
      } catch (err) {
        const message = err instanceof Error ? err.message : "Failed to sync offline hostel attendance.";
        const isConflict = /conflict|changed|locked/i.test(message);
        results.push({
          localOperationId: op.localOperationId,
          idempotencyKey: op.idempotencyKey,
          status: isConflict ? "CONFLICT" : "REJECTED",
          serverVersion: null,
          code: isConflict ? "HOSTEL_ATTENDANCE_CONFLICT" : "SYNC_REJECTED",
          message,
          ...(isConflict ? { conflictReason: message } : { rejectedReason: message }),
        });
      }
      continue;
    }

    if (op.operationType === "HOSTEL_RECORD_DRAFT") {
      try {
        await createHostelWorkspaceRecord({
          hostelId: op.payload.hostelId,
          kind: op.payload.kind,
          title: op.payload.title,
          priority: op.payload.priority,
          roomId: op.payload.roomId,
          studentId: op.payload.studentId,
          allocationId: op.payload.allocationId,
          assignedUserId: op.payload.assignedUserId,
          data: op.payload.data,
          idempotencyKey: op.idempotencyKey,
        });
        await withTenantTransaction(
          getPrismaClient(),
          { schoolId, actorId: userId, actorMembershipId: membershipId },
          async (tx) => {
            await tx.mobileSyncOperation.upsert({
              where: {
                schoolId_userId_idempotencyKey: { schoolId, userId, idempotencyKey: op.idempotencyKey },
              },
              create: {
                id: randomUUID(),
                schoolId,
                userId,
                membershipId,
                deviceKeyId: input.deviceKeyId,
                localOperationId: op.localOperationId,
                idempotencyKey: op.idempotencyKey,
                operationType: op.operationType,
                resourceType: "hostel_workspace_records",
                resourceId: op.resourceId,
                expectedVersion: op.expectedVersion,
                serverVersion: op.expectedVersion + 1,
                status: "SYNCED",
                clientCreatedAt: new Date(op.clientCreatedAt),
                syncedAt: new Date(),
              },
              update: { status: "SYNCED", serverVersion: op.expectedVersion + 1, syncedAt: new Date() },
            });
          },
        );
        results.push({
          localOperationId: op.localOperationId,
          idempotencyKey: op.idempotencyKey,
          status: "SYNCED",
          serverVersion: op.expectedVersion + 1,
          syncedAt: new Date().toISOString(),
        });
      } catch (err) {
        const message = err instanceof Error ? err.message : "Failed to sync offline hostel draft.";
        results.push({
          localOperationId: op.localOperationId,
          idempotencyKey: op.idempotencyKey,
          status: "REJECTED",
          serverVersion: null,
          code: "SYNC_REJECTED",
          message,
          rejectedReason: message,
        });
      }
      continue;
    }

    if (op.operationType === "EXAM_ATTENDANCE_DRAFT") {
      try {
        await listAndSaveExamAttendance(op.payload.examinationId, {
          scheduleId: op.payload.scheduleId,
          records: op.payload.records,
        });
        await withTenantTransaction(
          getPrismaClient(),
          { schoolId, actorId: userId, actorMembershipId: membershipId },
          async (tx) => {
            await tx.mobileSyncOperation.upsert({
              where: { schoolId_userId_idempotencyKey: { schoolId, userId, idempotencyKey: op.idempotencyKey } },
              create: {
                id: randomUUID(),
                schoolId,
                userId,
                membershipId,
                deviceKeyId: input.deviceKeyId,
                localOperationId: op.localOperationId,
                idempotencyKey: op.idempotencyKey,
                operationType: op.operationType,
                resourceType: "examination_attendance",
                resourceId: op.resourceId,
                expectedVersion: op.expectedVersion,
                serverVersion: op.expectedVersion + 1,
                status: "SYNCED",
                clientCreatedAt: new Date(op.clientCreatedAt),
                syncedAt: new Date(),
              },
              update: { status: "SYNCED", serverVersion: op.expectedVersion + 1, syncedAt: new Date() },
            });
          },
        );
        results.push({
          localOperationId: op.localOperationId,
          idempotencyKey: op.idempotencyKey,
          status: "SYNCED",
          serverVersion: op.expectedVersion + 1,
          syncedAt: new Date().toISOString(),
        });
      } catch (err) {
        const message = err instanceof Error ? err.message : "Failed to sync examination attendance.";
        results.push({
          localOperationId: op.localOperationId,
          idempotencyKey: op.idempotencyKey,
          status: /locked|conflict/i.test(message) ? "CONFLICT" : "REJECTED",
          serverVersion: null,
          code: "EXAM_ATTENDANCE_SYNC_CONFLICT",
          message,
          conflictReason: message,
        });
      }
      continue;
    }

    if (op.operationType === "EXAM_MARKS_DRAFT") {
      try {
        await saveBulkMarksEntries(op.payload.examinationId, { entries: op.payload.entries });
        await withTenantTransaction(
          getPrismaClient(),
          { schoolId, actorId: userId, actorMembershipId: membershipId },
          async (tx) => {
            await tx.mobileSyncOperation.upsert({
              where: { schoolId_userId_idempotencyKey: { schoolId, userId, idempotencyKey: op.idempotencyKey } },
              create: {
                id: randomUUID(),
                schoolId,
                userId,
                membershipId,
                deviceKeyId: input.deviceKeyId,
                localOperationId: op.localOperationId,
                idempotencyKey: op.idempotencyKey,
                operationType: op.operationType,
                resourceType: "marks_entries",
                resourceId: op.resourceId,
                expectedVersion: op.expectedVersion,
                serverVersion: op.expectedVersion + 1,
                status: "SYNCED",
                clientCreatedAt: new Date(op.clientCreatedAt),
                syncedAt: new Date(),
              },
              update: { status: "SYNCED", serverVersion: op.expectedVersion + 1, syncedAt: new Date() },
            });
          },
        );
        results.push({
          localOperationId: op.localOperationId,
          idempotencyKey: op.idempotencyKey,
          status: "SYNCED",
          serverVersion: op.expectedVersion + 1,
          syncedAt: new Date().toISOString(),
        });
      } catch (err) {
        const message = err instanceof Error ? err.message : "Failed to sync examination marks draft.";
        const isConflict = /locked|approved|submitted|conflict|exceed/i.test(message);
        results.push({
          localOperationId: op.localOperationId,
          idempotencyKey: op.idempotencyKey,
          status: isConflict ? "CONFLICT" : "REJECTED",
          serverVersion: null,
          code: isConflict ? "EXAM_MARKS_CONFLICT" : "SYNC_REJECTED",
          message,
          ...(isConflict ? { conflictReason: message } : { rejectedReason: message }),
        });
      }
      continue;
    }

    if (op.operationType === "EXAM_CONTROLLER_DRAFT") {
      try {
        await createOrUpdateControllerWorkspace({
          operation: "CREATE_RECORD",
          record: {
            examinationId: op.payload.examinationId ?? null,
            kind: op.payload.kind,
            title: op.payload.title,
            description: op.payload.description,
            priority: op.payload.priority,
            confidential: op.payload.kind === "EXAM_INCIDENT",
            data: op.payload.data,
            idempotencyKey: op.idempotencyKey,
          },
        });
        await withTenantTransaction(
          getPrismaClient(),
          { schoolId, actorId: userId, actorMembershipId: membershipId },
          async (tx) => {
            await tx.mobileSyncOperation.upsert({
              where: { schoolId_userId_idempotencyKey: { schoolId, userId, idempotencyKey: op.idempotencyKey } },
              create: {
                id: randomUUID(),
                schoolId,
                userId,
                membershipId,
                deviceKeyId: input.deviceKeyId,
                localOperationId: op.localOperationId,
                idempotencyKey: op.idempotencyKey,
                operationType: op.operationType,
                resourceType: "examination_controller_records",
                resourceId: op.resourceId,
                expectedVersion: op.expectedVersion,
                serverVersion: op.expectedVersion + 1,
                status: "SYNCED",
                clientCreatedAt: new Date(op.clientCreatedAt),
                syncedAt: new Date(),
              },
              update: { status: "SYNCED", serverVersion: op.expectedVersion + 1, syncedAt: new Date() },
            });
          },
        );
        results.push({
          localOperationId: op.localOperationId,
          idempotencyKey: op.idempotencyKey,
          status: "SYNCED",
          serverVersion: op.expectedVersion + 1,
          syncedAt: new Date().toISOString(),
        });
      } catch (err) {
        const message = err instanceof Error ? err.message : "Failed to sync examination controller record.";
        results.push({
          localOperationId: op.localOperationId,
          idempotencyKey: op.idempotencyKey,
          status: "CONFLICT",
          serverVersion: null,
          code: "EXAM_CONTROLLER_SYNC_CONFLICT",
          message,
          conflictReason: message,
        });
      }
      continue;
    }

    if (op.operationType === "INVENTORY_COUNT_DRAFT") {
      try {
        await countInventoryStocktakeItem(op.payload.stocktakeId, op.payload.lineId, {
          countedQuantity: op.payload.countedQuantity,
          reason: op.payload.reason,
        });
        results.push({
          localOperationId: op.localOperationId,
          idempotencyKey: op.idempotencyKey,
          status: "SYNCED",
          serverVersion: op.expectedVersion + 1,
          syncedAt: new Date().toISOString(),
        });
      } catch (err) {
        const message = err instanceof Error ? err.message : "Failed to sync inventory physical count.";
        results.push({
          localOperationId: op.localOperationId,
          idempotencyKey: op.idempotencyKey,
          status: /conflict|submitted|approved|locked/i.test(message) ? "CONFLICT" : "REJECTED",
          serverVersion: null,
          code: "INVENTORY_COUNT_CONFLICT",
          message,
          conflictReason: message,
        });
      }
      continue;
    }

    if (op.operationType === "INVENTORY_MAINTENANCE_DRAFT") {
      try {
        await createAssetWorkOrder({
          assetId: op.payload.assetId,
          title: op.payload.title,
          description: op.payload.description,
          idempotencyKey: op.idempotencyKey,
        });
        results.push({
          localOperationId: op.localOperationId,
          idempotencyKey: op.idempotencyKey,
          status: "SYNCED",
          serverVersion: op.expectedVersion + 1,
          syncedAt: new Date().toISOString(),
        });
      } catch (err) {
        const message = err instanceof Error ? err.message : "Failed to sync offline maintenance draft.";
        results.push({
          localOperationId: op.localOperationId,
          idempotencyKey: op.idempotencyKey,
          status: "CONFLICT",
          serverVersion: null,
          code: "INVENTORY_MAINTENANCE_CONFLICT",
          message,
          conflictReason: message,
        });
      }
      continue;
    }

    if (op.operationType === "INVENTORY_MANAGER_DRAFT") {
      try {
        await mutateInventoryManagerWorkspace({
          operation: "CREATE_RECORD",
          record: {
            warehouseId: op.payload.warehouseId ?? null,
            itemId: op.payload.itemId ?? null,
            kind: op.payload.kind,
            title: op.payload.title,
            description: op.payload.description,
            priority: op.payload.priority,
            confidential: false,
            data: op.payload.data,
            idempotencyKey: op.idempotencyKey,
          },
        });
        results.push({
          localOperationId: op.localOperationId,
          idempotencyKey: op.idempotencyKey,
          status: "SYNCED",
          serverVersion: op.expectedVersion + 1,
          syncedAt: new Date().toISOString(),
        });
      } catch (err) {
        const message = err instanceof Error ? err.message : "Failed to sync inventory draft record.";
        results.push({
          localOperationId: op.localOperationId,
          idempotencyKey: op.idempotencyKey,
          status: "CONFLICT",
          serverVersion: null,
          code: "INVENTORY_RECORD_CONFLICT",
          message,
          conflictReason: message,
        });
      }
      continue;
    }
  }

  const nowIso = new Date().toISOString();
  return {
    processedAt: nowIso,
    syncedAt: nowIso,
    results,
  };
}

export async function recordMobileDiagnostic(rawInput: unknown) {
  const input = diagnosticsSchema.parse(rawInput);
  const verified = await getVerifiedSchoolActorWithSession();
  if (!verified) {
    throw new MobileServiceError("Authentication required.", 401, "UNAUTHENTICATED");
  }
  const safeMessage = sanitizeDiagnosticText(input.message);
  const safeStack = input.sanitizedStack ? sanitizeDiagnosticText(input.sanitizedStack) : null;

  await withTenantTransaction(
    getPrismaClient(),
    {
      schoolId: verified.actor.schoolId!,
      actorId: verified.actor.userId,
      actorMembershipId: verified.actor.membershipId!,
    },
    async (tx) => {
      await writeAuditEvent(
        tx,
        {
          schoolId: verified.actor.schoolId!,
          actorId: verified.actor.userId,
          actorMembershipId: verified.actor.membershipId!,
        },
        {
          action: "mobile.diagnostic.recorded",
          entityType: "MobileClientDiagnostic",
          entityId: verified.session.sessionId,
          metadata: {
            level: input.level,
            category: input.category,
            platform: input.platform,
            appVersion: input.appVersion,
            osVersion: input.osVersion,
            correlationId: input.correlationId ?? null,
            message: safeMessage,
            hasStack: Boolean(safeStack),
          },
        },
      );
    },
  );
  return { recorded: true };
}

export async function verifyMobileScannedCode(rawInput: unknown) {
  const input = qrVerifySchema.parse(rawInput);
  const verified = await getVerifiedSchoolActorWithSession();
  if (!verified) {
    throw new MobileServiceError("Authentication required.", 401, "UNAUTHENTICATED");
  }
  const raw = input.rawContent.trim();
  const schoolId = verified.actor.schoolId!;

  // Untrusted input check: reject arbitrary URLs or script schemes immediately.
  if (/^(javascript:|data:|file:|intent:|http:\/\/|https:\/\/)/i.test(raw)) {
    await withTenantTransaction(
      getPrismaClient(),
      { schoolId, actorId: verified.actor.userId, actorMembershipId: verified.actor.membershipId! },
      async (tx) => {
        await tx.mobileSecurityEvent
          .create({
            data: {
              id: randomUUID(),
              schoolId,
              userId: verified.actor.userId,
              sessionId: verified.session.sessionId,
              eventType: "UNTRUSTED_QR_REJECTED",
              severity: "WARNING",
              metadata: { reason: "url_or_script_scheme_blocked" },
            },
          })
          .catch(() => undefined);
      },
    );
    throw new MobileServiceError(
      "Scanned QR contains an untrusted URL or unsupported scheme and was blocked.",
      400,
      "UNTRUSTED_QR_REJECTED",
    );
  }

  return withTenantTransaction(
    getPrismaClient(),
    { schoolId, actorId: verified.actor.userId, actorMembershipId: verified.actor.membershipId! },
    async (tx) => {
      const workspace = await resolveSchoolWorkspaceContext({
        actor: verified.actor,
        rawSessionToken: verified.rawSessionToken,
      });
      if (workspace.status !== "READY") {
        throw new MobileServiceError(workspace.message, 403, workspace.status);
      }
      const perms = new Set(workspace.context.permissions);
      const schoolWidePermissions = new Set(workspace.context.schoolWidePermissions);
      const branchIds = workspace.context.branchId
        ? [workspace.context.branchId]
        : workspace.context.authorizedBranchIds;
      const today = new Date(new Date().toISOString().slice(0, 10));

      const cleanCode = raw.replace(/^(LIB|ASSET|INV|LOC|STUDENT|EMP|VISITOR|GATEPASS|ADMIT):/i, "").trim();
      const prefix = raw.includes(":") ? raw.split(":")[0]!.toUpperCase() : null;

      if (input.expectedKind === "ASSET" || prefix === "ASSET") {
        const asset = perms.has("assets.view")
          ? await tx.schoolAsset.findFirst({
              where: {
                schoolId,
                ...(schoolWidePermissions.has("assets.view") ? {} : { branchId: { in: branchIds } }),
                OR: [
                  { assetCode: cleanCode },
                  ...(z.uuid().safeParse(cleanCode).success ? [{ tagToken: cleanCode }] : []),
                ],
              },
              select: { id: true, assetCode: true, name: true },
            })
          : null;
        return {
          kind: "ASSET" as const,
          verified: Boolean(asset),
          requiresStaffIdentityCheck: false,
          record: asset,
        };
      }

      if (
        input.expectedKind === "INVENTORY_ITEM" ||
        prefix === "INV" ||
        (input.expectedKind === "AUTO" && !prefix && perms.has("inventory.view"))
      ) {
        if (perms.has("inventory.view")) {
          const item = await tx.inventoryItem.findFirst({
            where: {
              schoolId,
              status: "ACTIVE",
              OR: [{ sku: cleanCode }, ...(z.uuid().safeParse(cleanCode).success ? [{ id: cleanCode }] : [])],
            },
            select: { id: true, sku: true, name: true, unitCode: true, trackingType: true, reorderLevelMilli: true },
          });
          if (item) {
            return {
              kind: "INVENTORY_ITEM" as const,
              verified: true,
              requiresStaffIdentityCheck: false,
              record: {
                itemId: item.id,
                sku: item.sku,
                name: item.name,
                unitCode: item.unitCode,
                trackingType: item.trackingType,
                reorderLevel: String(Number(item.reorderLevelMilli) / 1000),
              },
            };
          }
        }
      }

      if (
        input.expectedKind === "STORAGE_LOCATION" ||
        prefix === "LOC" ||
        (input.expectedKind === "AUTO" && perms.has("inventory.view"))
      ) {
        if (perms.has("inventory.view")) {
          const loc = await tx.inventoryStorageLocation.findFirst({
            where: { schoolId, isActive: true, code: cleanCode.toUpperCase() },
            select: { id: true, code: true, name: true, warehouseId: true },
          });
          if (loc) {
            return {
              kind: "STORAGE_LOCATION" as const,
              verified: true,
              requiresStaffIdentityCheck: false,
              record: loc,
            };
          }
        }
      }

      if (
        input.expectedKind === "ADMIT_CARD" ||
        prefix === "ADMIT" ||
        (input.expectedKind === "AUTO" && (perms.has("examinations.view") || perms.has("school.exams.view")))
      ) {
        if (perms.has("examinations.view") || perms.has("school.exams.view")) {
          const card = await tx.examinationAdmitCard.findFirst({
            where: { schoolId, OR: [{ cardNumber: cleanCode }, { qrVerifyHash: cleanCode }] },
            include: {
              examination: { select: { id: true, name: true } },
              candidate: { select: { examRollNumber: true } },
              student: { select: { preferredDisplayName: true, admissionNumber: true } },
            },
          });
          if (card) {
            return {
              kind: "ADMIT_CARD" as const,
              verified: !card.revokedAt,
              requiresStaffIdentityCheck: Boolean(card.revokedAt),
              record: {
                admitCardId: card.id,
                cardNumber: card.cardNumber,
                examinationId: card.examinationId,
                examinationName: card.examination.name,
                examRollNumber: card.candidate.examRollNumber,
                studentName: card.student.preferredDisplayName,
                admissionNumber: card.student.admissionNumber,
                revokedAt: card.revokedAt?.toISOString() ?? null,
              },
            };
          }
        }
      }

      if (
        input.expectedKind === "LIBRARY_COPY" ||
        prefix === "LIB" ||
        (input.expectedKind === "AUTO" && perms.has("library.view"))
      ) {
        if (perms.has("library.view")) {
          const copy = await tx.libraryBookCopy.findFirst({
            where: {
              schoolId,
              OR: [{ barcode: cleanCode }, { accessionNumber: cleanCode }],
            },
            include: {
              edition: { include: { title: { select: { title: true } } } },
            },
          });
          if (copy) {
            return {
              kind: "LIBRARY_COPY" as const,
              verified: true,
              requiresStaffIdentityCheck: false,
              record: {
                copyId: copy.id,
                barcode: copy.barcode,
                accessionNumber: copy.accessionNumber,
                title: copy.edition.title.title,
                status: copy.status,
              },
            };
          }
        }
      }

      if (
        input.expectedKind === "VISITOR_PASS" ||
        prefix === "VISITOR" ||
        (input.expectedKind === "AUTO" && perms.has("visitors.view"))
      ) {
        if (perms.has("visitors.view") && z.uuid().safeParse(cleanCode).success) {
          const visitor = await tx.frontOfficeVisitor.findFirst({
            where: {
              schoolId,
              passToken: cleanCode,
              ...(schoolWidePermissions.has("visitors.view") ? {} : { branchId: { in: branchIds } }),
            },
            select: {
              id: true,
              visitorName: true,
              status: true,
              purpose: true,
              checkedInAt: true,
              passExpiresAt: true,
            },
          });
          if (visitor) {
            return {
              kind: "VISITOR_PASS" as const,
              verified: visitor.status === "CHECKED_IN" && visitor.passExpiresAt > new Date(),
              requiresStaffIdentityCheck: true,
              record: {
                visitorId: visitor.id,
                visitorName: visitor.visitorName,
                status: visitor.status,
                purpose: visitor.purpose,
                expiresAt: visitor.passExpiresAt.toISOString(),
              },
            };
          }
        }
      }

      if (
        input.expectedKind === "GATE_PASS" ||
        prefix === "GATEPASS" ||
        (input.expectedKind === "AUTO" && (perms.has("hostel.view") || perms.has("visitors.view")))
      ) {
        if (perms.has("hostel.view") || perms.has("visitors.view")) {
          const canAllBranches =
            schoolWidePermissions.has("hostel.view") || schoolWidePermissions.has("visitors.view");
          const pass = await tx.hostelGatePass.findFirst({
            where: {
              schoolId,
              passNumber: cleanCode,
              ...(canAllBranches ? {} : { branchId: { in: branchIds } }),
            },
            select: {
              id: true,
              leaveRequestId: true,
              pickupGuardianRelationshipId: true,
              passNumber: true,
              pickupPersonName: true,
              status: true,
              validUntil: true,
            },
          });
          if (pass) {
            const now = new Date();
            const leave = await tx.hostelLeaveRequest.findFirst({
              where: { id: pass.leaveRequestId, schoolId },
              select: {
                studentId: true,
                allocationId: true,
                guardianRelationshipId: true,
                status: true,
                guardianAuthorizedAt: true,
                departureAt: true,
                returnBy: true,
              },
            });
            const [allocation, guardian, student] = await Promise.all([
              leave
                ? tx.hostelAllocation.findFirst({
                    where: { id: leave.allocationId, schoolId, status: "ACTIVE" },
                    select: { id: true },
                  })
                : Promise.resolve(null),
              leave
                ? tx.studentGuardianRelationship.findFirst({
                    where: {
                      id: pass.pickupGuardianRelationshipId ?? leave.guardianRelationshipId,
                      schoolId,
                      studentId: leave.studentId,
                      status: "ACTIVE",
                      isAuthorizedPickup: true,
                      revokedAt: null,
                      verifiedAt: { not: null },
                    },
                    select: { id: true },
                  })
                : Promise.resolve(null),
              leave
                ? tx.student.findFirst({
                    where: { id: leave.studentId, schoolId, status: "ACTIVE" },
                    select: { preferredDisplayName: true, admissionNumber: true },
                  })
                : Promise.resolve(null),
            ]);
            const guardianValid = Boolean(guardian && allocation && student);
            const leaveValid = Boolean(
              leave &&
                leave.status === "APPROVED" &&
                leave.guardianAuthorizedAt &&
                leave.departureAt <= now &&
                leave.returnBy > now,
            );
            const verifiedPass =
              pass.status === "APPROVED" && pass.validUntil > now && leaveValid && guardianValid;
            return {
              kind: "GATE_PASS" as const,
              verified: verifiedPass,
              // Never authorize child release by QR possession alone.
              requiresStaffIdentityCheck: true,
              notice: verifiedPass
                ? "QR verification alone never authorizes child release. Verify guardian identity and complete staff sign-off."
                : "Gate pass cannot be released: check pass expiry, leave window, and guardian pickup authorization.",
              record: {
                passId: pass.id,
                passNumber: pass.passNumber,
                studentName: student?.preferredDisplayName ?? null,
                admissionNumber: student?.admissionNumber ?? null,
                pickupPersonName: pass.pickupPersonName,
                guardianAuthorizationValid: guardianValid,
                status: pass.status,
                validUntil: pass.validUntil.toISOString(),
              },
            };
          }
        }
      }

      if (
        input.expectedKind === "STUDENT_ID" ||
        prefix === "STUDENT" ||
        (input.expectedKind === "AUTO" && perms.has("students.view"))
      ) {
        if (perms.has("students.view")) {
          const student = await tx.student.findFirst({
            where: {
              schoolId,
              archivedAt: null,
              ...(schoolWidePermissions.has("students.view") ? {} : { currentBranchId: { in: branchIds } }),
              OR: [{ identityCards: { some: { qrReferenceCode: cleanCode } } }, { admissionNumber: cleanCode }],
            },
            select: {
              id: true, admissionNumber: true, preferredDisplayName: true, status: true,
              identityCards: {
                where: { qrReferenceCode: cleanCode },
                take: 1,
                select: { cardNumber: true, status: true, revokedAt: true, expiresAt: true },
              },
            },
          });
          if (student) {
            const card = student.identityCards[0];
            return {
              kind: "STUDENT_ID" as const,
              verified: student.status === "ACTIVE" &&
                (!card || (card.status === "ACTIVE" && !card.revokedAt && (!card.expiresAt || card.expiresAt >= today))),
              requiresStaffIdentityCheck: true,
              record: {
                studentId: student.id,
                admissionNumber: student.admissionNumber,
                displayName: student.preferredDisplayName,
                status: student.status,
                ...(card ? { cardNumber: card.cardNumber } : {}),
              },
            };
          }
        }
      }

      if (
        input.expectedKind === "EMPLOYEE_ID" ||
        prefix === "EMP" ||
        (input.expectedKind === "AUTO" && perms.has("employees.view"))
      ) {
        if (perms.has("employees.view")) {
          const emp = await tx.employee.findFirst({
            where: {
              schoolId,
              ...(schoolWidePermissions.has("employees.view") ? {} : { currentBranchId: { in: branchIds } }),
              OR: [{ identityCards: { some: { qrReferenceCode: cleanCode } } }, { employeeCode: cleanCode }],
            },
            select: {
              id: true, employeeCode: true, displayName: true, status: true,
              identityCards: {
                where: { qrReferenceCode: cleanCode },
                take: 1,
                select: { cardNumber: true, status: true, revokedAt: true, expiresAt: true },
              },
            },
          });
          if (emp) {
            const card = emp.identityCards[0];
            return {
              kind: "EMPLOYEE_ID" as const,
              verified: emp.status === "ACTIVE" &&
                (!card || (card.status === "ACTIVE" && !card.revokedAt && (!card.expiresAt || card.expiresAt >= today))),
              requiresStaffIdentityCheck: false,
              record: {
                employeeId: emp.id,
                employeeCode: emp.employeeCode,
                displayName: emp.displayName,
                status: emp.status,
                ...(card ? { cardNumber: card.cardNumber } : {}),
              },
            };
          }
        }
      }

      return {
        kind: input.expectedKind,
        verified: false,
        requiresStaffIdentityCheck: false,
        record: null,
      };
    },
  );
}
