import "server-only";
import { randomUUID } from "node:crypto";
import { writeAuditEvent, writePlatformAuditEvent } from "@arclivo/database/audit";
import { getPrismaClient } from "@arclivo/database/client";
import { withPlatformTransaction, withTenantTransaction } from "@arclivo/database/tenant";
import {
  authorizePlatformPermissionInTransaction,
  authorizeSchoolPermissionInTransaction,
  type VerifiedPlatformActor,
  type VerifiedSchoolActor,
} from "@arclivo/permissions/server";
import { z } from "zod";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";
import { MobileServiceError } from "./mobile-core.service";

const platformMobilePolicyUpdateSchema = z
  .object({
    platform: z.enum(["ANDROID", "IOS"]),
    releaseChannel: z.enum(["development", "preview", "production"]),
    apiVersion: z.string().trim().min(1).max(16).default("1.0"),
    minSupportedVersion: z.string().trim().regex(/^\d+\.\d+\.\d+$/),
    recommendedVersion: z.string().trim().regex(/^\d+\.\d+\.\d+$/),
    latestBuildNumber: z.number().int().min(1).max(1_000_000),
    maintenanceEnabled: z.boolean(),
    maintenanceMessage: z.string().trim().max(500).nullable().optional(),
    affectedServices: z.array(z.string().trim().min(1).max(40)).max(12).default([]),
  })
  .strict();

const schoolMobilePolicyUpdateSchema = z
  .object({
    accentColorHex: z
      .string()
      .trim()
      .regex(/^#[0-9A-Fa-f]{6}$/)
      .nullable()
      .optional(),
    darkAccentColorHex: z
      .string()
      .trim()
      .regex(/^#[0-9A-Fa-f]{6}$/)
      .nullable()
      .optional(),
    biometricLockAllowed: z.boolean().default(true),
    offlineDraftsEnabled: z.boolean().default(true),
    lowBandwidthDefault: z.boolean().default(false),
    pushNotificationsEnabled: z.boolean().default(true),
    defaultLanguage: z.enum(["en", "hi"]).default("en"),
    enabledModulesJson: z.record(z.string(), z.boolean()).default({}),
  })
  .strict();

export async function getPlatformMobileOverview(actor: VerifiedPlatformActor) {
  return withPlatformTransaction(
    getPrismaClient(),
    { userId: actor.userId, platformMembershipId: actor.platformMembershipId! },
    async (tx) => {
      const decision = await authorizePlatformPermissionInTransaction(tx, {
        actor,
        permission: "platform.mobile.view",
      });
      if (!decision.allowed) {
        throw new MobileServiceError("Platform mobile access denied.", 403, "FORBIDDEN");
      }

      const [policies, deviceCounts, securityEventsCount] = await Promise.all([
        tx.mobileAppVersionPolicy.findMany({
          orderBy: [{ platform: "asc" }, { releaseChannel: "asc" }],
        }),
        tx.mobileDeviceRegistration
          .groupBy({
            by: ["platform", "isActive"],
            _count: { _all: true },
          })
          .catch(() => []),
        tx.mobileSecurityEvent.count().catch(() => 0),
      ]);

      return {
        policies: policies.map((p) => ({
          ...p,
          updatedAt: p.updatedAt.toISOString(),
        })),
        aggregateDevices: deviceCounts.map((row) => ({
          platform: row.platform,
          isActive: row.isActive,
          count: row._count._all,
        })),
        securityEventsCount,
        pushInfrastructure: {
          provider: process.env.MOBILE_PUSH_PROVIDER ?? "EXPO_PUSH",
          fcmConfigured: Boolean(process.env.FCM_SERVICE_ACCOUNT_JSON || process.env.FCM_SERVER_KEY),
          apnsConfigured: Boolean(process.env.APNS_KEY_ID && process.env.APNS_TEAM_ID),
        },
      };
    },
  );
}

export async function updatePlatformMobilePolicy(actor: VerifiedPlatformActor, rawInput: unknown) {
  const input = platformMobilePolicyUpdateSchema.parse(rawInput);
  return withPlatformTransaction(
    getPrismaClient(),
    { userId: actor.userId, platformMembershipId: actor.platformMembershipId! },
    async (tx) => {
      const decision = await authorizePlatformPermissionInTransaction(tx, {
        actor,
        permission: "platform.mobile.manage",
      });
      if (!decision.allowed) {
        throw new MobileServiceError("Platform mobile management denied.", 403, "FORBIDDEN");
      }

      const saved = await tx.mobileAppVersionPolicy.upsert({
        where: {
          platform_releaseChannel: {
            platform: input.platform,
            releaseChannel: input.releaseChannel,
          },
        },
        create: {
          id: randomUUID(),
          platform: input.platform,
          releaseChannel: input.releaseChannel,
          apiVersion: input.apiVersion,
          minSupportedVersion: input.minSupportedVersion,
          recommendedVersion: input.recommendedVersion,
          latestBuildNumber: input.latestBuildNumber,
          maintenanceEnabled: input.maintenanceEnabled,
          maintenanceMessage: input.maintenanceMessage ?? null,
          affectedServices: input.affectedServices,
          updatedByUserId: actor.userId,
        },
        update: {
          apiVersion: input.apiVersion,
          minSupportedVersion: input.minSupportedVersion,
          recommendedVersion: input.recommendedVersion,
          latestBuildNumber: input.latestBuildNumber,
          maintenanceEnabled: input.maintenanceEnabled,
          maintenanceMessage: input.maintenanceMessage ?? null,
          affectedServices: input.affectedServices,
          updatedByUserId: actor.userId,
        },
      });

      await writePlatformAuditEvent(
        tx,
        { actorId: actor.userId, platformMembershipId: actor.platformMembershipId! },
        {
          action: "platform.mobile.policy_updated",
          entityType: "MobileAppVersionPolicy",
          entityId: saved.id,
          metadata: {
            platform: saved.platform,
            releaseChannel: saved.releaseChannel,
            minSupportedVersion: saved.minSupportedVersion,
            maintenanceEnabled: saved.maintenanceEnabled,
          },
        },
      );
      return saved;
    },
  );
}

export async function getSchoolMobileSettings(actor: VerifiedSchoolActor) {
  const workspace = await resolveSchoolWorkspaceContext({ actor });
  if (workspace.status !== "READY") {
    throw new MobileServiceError(workspace.message, 403, workspace.status);
  }
  const schoolId = actor.schoolId!;

  return withTenantTransaction(
    getPrismaClient(),
    { schoolId, actorId: actor.userId, actorMembershipId: actor.membershipId! },
    async (tx) => {
      const decision = await authorizeSchoolPermissionInTransaction(tx, {
        actor,
        permission: "school.mobile.view",
      });
      if (!decision.allowed) {
        throw new MobileServiceError("School mobile settings access denied.", 403, "FORBIDDEN");
      }

      const [policy, deviceCounts, deliveryCounts] = await Promise.all([
        tx.mobileSchoolPolicy.findUnique({ where: { schoolId } }).catch(() => null),
        tx.mobileDeviceRegistration
          .groupBy({
            by: ["platform", "isActive"],
            where: { schoolId },
            _count: { _all: true },
          })
          .catch(() => []),
        tx.mobilePushDeliveryAttempt
          .groupBy({
            by: ["status"],
            where: { schoolId },
            _count: { _all: true },
          })
          .catch(() => []),
      ]);

      return {
        schoolName: workspace.branding.schoolName,
        schoolCode: workspace.branding.schoolCode,
        policy: {
          accentColorHex: policy?.accentColorHex ?? "#4F46E5",
          darkAccentColorHex: policy?.darkAccentColorHex ?? "#818CF8",
          biometricLockAllowed: policy?.biometricLockAllowed ?? true,
          offlineDraftsEnabled: policy?.offlineDraftsEnabled ?? true,
          lowBandwidthDefault: policy?.lowBandwidthDefault ?? false,
          pushNotificationsEnabled: policy?.pushNotificationsEnabled ?? true,
          defaultLanguage: (policy?.defaultLanguage === "hi" ? "hi" : "en") as "en" | "hi",
          enabledModulesJson: (policy?.enabledModulesJson ?? {}) as Record<string, boolean>,
        },
        aggregateDevices: deviceCounts.map((d) => ({
          platform: d.platform,
          isActive: d.isActive,
          count: d._count._all,
        })),
        pushDeliveryStats: deliveryCounts.map((s) => ({
          status: s.status,
          count: s._count._all,
        })),
      };
    },
  );
}

export async function updateSchoolMobileSettings(actor: VerifiedSchoolActor, rawInput: unknown) {
  const input = schoolMobilePolicyUpdateSchema.parse(rawInput);
  const schoolId = actor.schoolId!;
  return withTenantTransaction(
    getPrismaClient(),
    { schoolId, actorId: actor.userId, actorMembershipId: actor.membershipId! },
    async (tx) => {
      const decision = await authorizeSchoolPermissionInTransaction(tx, {
        actor,
        permission: "school.mobile.manage",
      });
      if (!decision.allowed) {
        throw new MobileServiceError("School mobile settings update denied.", 403, "FORBIDDEN");
      }

      const saved = await tx.mobileSchoolPolicy.upsert({
        where: { schoolId },
        create: {
          id: randomUUID(),
          schoolId,
          accentColorHex: input.accentColorHex ?? null,
          darkAccentColorHex: input.darkAccentColorHex ?? null,
          biometricLockAllowed: input.biometricLockAllowed,
          offlineDraftsEnabled: input.offlineDraftsEnabled,
          lowBandwidthDefault: input.lowBandwidthDefault,
          pushNotificationsEnabled: input.pushNotificationsEnabled,
          defaultLanguage: input.defaultLanguage,
          enabledModulesJson: input.enabledModulesJson,
          updatedByUserId: actor.userId,
        },
        update: {
          accentColorHex: input.accentColorHex ?? null,
          darkAccentColorHex: input.darkAccentColorHex ?? null,
          biometricLockAllowed: input.biometricLockAllowed,
          offlineDraftsEnabled: input.offlineDraftsEnabled,
          lowBandwidthDefault: input.lowBandwidthDefault,
          pushNotificationsEnabled: input.pushNotificationsEnabled,
          defaultLanguage: input.defaultLanguage,
          enabledModulesJson: input.enabledModulesJson,
          updatedByUserId: actor.userId,
        },
      });

      await writeAuditEvent(
        tx,
        { schoolId, actorId: actor.userId, actorMembershipId: actor.membershipId! },
        {
          action: "school.mobile.policy_updated",
          entityType: "MobileSchoolPolicy",
          entityId: saved.id,
          metadata: {
            biometricLockAllowed: saved.biometricLockAllowed,
            offlineDraftsEnabled: saved.offlineDraftsEnabled,
            pushNotificationsEnabled: saved.pushNotificationsEnabled,
            defaultLanguage: saved.defaultLanguage,
          },
        },
      );
      return saved;
    },
  );
}
