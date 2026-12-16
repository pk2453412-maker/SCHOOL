import "server-only";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { getPrismaClient } from "@arclivo/database/client";
import { withPlatformTransaction } from "@arclivo/database/tenant";
import { writePlatformAuditEvent } from "@arclivo/database/audit";
import {
  provisionSchoolInTransaction,
  type ProvisionedSchool,
} from "@arclivo/database/provisioning";
import {
  authorizePlatformPermissionInTransaction,
  type VerifiedPlatformActor,
} from "@arclivo/permissions/server";

export class PlatformSchoolProvisioningError extends Error {
  constructor(
    message: string,
    readonly status: 400 | 403 | 404 | 409,
  ) {
    super(message);
    this.name = "PlatformSchoolProvisioningError";
  }
}

const activationInputSchema = z.object({
  reason: z.string().trim().min(5).max(500),
}).strict();

function isUniqueConstraintError(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === "P2002";
}

export async function createPlatformSchool(
  actor: VerifiedPlatformActor,
  input: unknown,
): Promise<ProvisionedSchool> {
  if (!actor.platformMembershipId) {
    throw new PlatformSchoolProvisioningError("A verified platform membership is required.", 403);
  }
  const requestId = randomUUID();
  const provision = () =>
    withPlatformTransaction(
      getPrismaClient(),
      { userId: actor.userId, platformMembershipId: actor.platformMembershipId!, requestId },
      async (transaction) => {
        const decision = await authorizePlatformPermissionInTransaction(transaction, {
          actor,
          permission: "platform.schools.create",
          requestId,
        });
        if (!decision.allowed || decision.scope !== "PLATFORM") {
          throw new PlatformSchoolProvisioningError(
            "Your platform role cannot create schools.",
            403,
          );
        }
        return provisionSchoolInTransaction(transaction, input, {
          actorId: actor.userId,
          platformMembershipId: actor.platformMembershipId!,
        });
      },
      { timeout: 30_000 },
    );

  try {
    return await provision();
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      // A concurrent retry with the same idempotency key may have committed.
      // Re-enter the authorized transaction so the provisioner can return it.
      try {
        return await provision();
      } catch (retryError) {
        if (isUniqueConstraintError(retryError)) {
          throw new PlatformSchoolProvisioningError(
            "That school code or tenant slug is already in use.",
            409,
          );
        }
        throw retryError;
      }
    }
    if (error instanceof Error && error.message.includes("idempotency key")) {
      throw new PlatformSchoolProvisioningError(
        "This request key was already used with different school information.",
        409,
      );
    }
    throw error;
  }
}

export async function activatePlatformSchool(
  actor: VerifiedPlatformActor,
  schoolIdInput: unknown,
  input: unknown,
) {
  const schoolId = z.uuid().safeParse(schoolIdInput);
  if (!schoolId.success) {
    throw new PlatformSchoolProvisioningError("The school identifier is invalid.", 400);
  }
  const parsed = activationInputSchema.safeParse(input);
  if (!parsed.success) {
    throw new PlatformSchoolProvisioningError("A short activation reason is required.", 400);
  }
  if (!actor.platformMembershipId) {
    throw new PlatformSchoolProvisioningError("A verified platform membership is required.", 403);
  }

  const requestId = randomUUID();
  return withPlatformTransaction(
    getPrismaClient(),
    {
      userId: actor.userId,
      platformMembershipId: actor.platformMembershipId,
      platformSchoolId: schoolId.data,
      requestId,
    },
    async (transaction) => {
      const decision = await authorizePlatformPermissionInTransaction(transaction, {
        actor,
        permission: "platform.schools.create",
        requestId,
      });
      if (!decision.allowed || decision.scope !== "PLATFORM") {
        throw new PlatformSchoolProvisioningError("Your platform role cannot complete school provisioning.", 403);
      }

      const school = await transaction.school.findUnique({
        where: { id: schoolId.data },
        select: {
          id: true,
          schoolCode: true,
          status: true,
          provisioningRecord: { select: { status: true } },
          branches: { where: { isActive: true }, select: { id: true }, take: 1 },
          academicSessions: {
            where: { isCurrent: true, status: "ACTIVE" },
            select: { id: true },
            take: 1,
          },
          website: { select: { id: true } },
          subscriptions: {
            where: { status: { in: ["TRIALING", "ACTIVE"] } },
            select: { id: true },
            take: 1,
          },
          schoolMemberships: {
            where: {
              membershipType: "SCHOOL_OWNER",
              status: "ACTIVE",
              user: { status: "ACTIVE" },
              roleAssignments: {
                some: {
                  status: "ACTIVE",
                  role: { key: "SCHOOL_OWNER", context: "SCHOOL", isActive: true },
                },
              },
            },
            select: { id: true },
            take: 1,
          },
        },
      });
      if (!school) throw new PlatformSchoolProvisioningError("School not found.", 404);
      if (school.status === "ACTIVE") {
        return { schoolId: school.id, schoolCode: school.schoolCode, status: school.status, alreadyActive: true };
      }
      if (school.status !== "PENDING") {
        throw new PlatformSchoolProvisioningError("Only a pending provisioned school can be activated.", 409);
      }
      if (
        school.provisioningRecord?.status !== "COMPLETED" ||
        school.branches.length === 0 ||
        school.academicSessions.length === 0 ||
        !school.website ||
        school.subscriptions.length === 0 ||
        school.schoolMemberships.length === 0
      ) {
        throw new PlatformSchoolProvisioningError(
          "Complete the school owner, campus, academic session, website, and trial subscription before activation.",
          409,
        );
      }

      const activated = await transaction.school.update({
        where: { id: school.id },
        data: { status: "ACTIVE" },
        select: { id: true, schoolCode: true, status: true },
      });
      await writePlatformAuditEvent(transaction, {
        actorId: actor.userId,
        platformMembershipId: actor.platformMembershipId!,
        requestId,
      }, {
        action: "school.provisioning.activated",
        entityType: "School",
        entityId: school.id,
        metadata: { schoolCode: school.schoolCode, reason: parsed.data.reason },
      });
      return { schoolId: activated.id, schoolCode: activated.schoolCode, status: activated.status, alreadyActive: false };
    },
    { timeout: 30_000 },
  );
}

export async function applyIncludedPlatformSchoolFeatures(
  actor: VerifiedPlatformActor,
  schoolIdInput: unknown,
) {
  const schoolId = z.uuid().safeParse(schoolIdInput);
  if (!schoolId.success) {
    throw new PlatformSchoolProvisioningError("The school identifier is invalid.", 400);
  }
  if (!actor.platformMembershipId) {
    throw new PlatformSchoolProvisioningError("A verified platform membership is required.", 403);
  }

  const requestId = randomUUID();
  return withPlatformTransaction(
    getPrismaClient(),
    {
      userId: actor.userId,
      platformMembershipId: actor.platformMembershipId,
      platformSchoolId: schoolId.data,
      requestId,
    },
    async (transaction) => {
      const decision = await authorizePlatformPermissionInTransaction(transaction, {
        actor,
        permission: "platform.schools.create",
        requestId,
      });
      if (!decision.allowed || decision.scope !== "PLATFORM") {
        throw new PlatformSchoolProvisioningError("Your platform role cannot configure school modules.", 403);
      }

      const school = await transaction.school.findUnique({
        where: { id: schoolId.data },
        select: {
          id: true,
          subscriptions: {
            where: { status: { in: ["TRIALING", "ACTIVE"] } },
            orderBy: [{ createdAt: "desc" }, { id: "desc" }],
            take: 1,
            select: {
              status: true,
              planVersion: {
                select: { version: true, plan: { select: { code: true } }, configuration: true },
              },
            },
          },
        },
      });
      if (!school) throw new PlatformSchoolProvisioningError("School not found.", 404);
      const subscription = school.subscriptions[0];
      if (!subscription) {
        throw new PlatformSchoolProvisioningError("Assign an active or trial subscription before enabling its modules.", 409);
      }

      const configuration = subscription.planVersion.configuration as { features?: unknown } | null;
      const requestedFeatures = Array.isArray(configuration?.features)
        ? [...new Set(configuration.features.filter((feature): feature is string => typeof feature === "string"))]
        : [];
      if (requestedFeatures.length === 0) {
        throw new PlatformSchoolProvisioningError("The assigned plan does not include any supported modules.", 409);
      }

      const definitions = await transaction.featureDefinition.findMany({
        where: { key: { in: requestedFeatures } },
        select: { id: true, key: true },
      });
      if (definitions.length !== requestedFeatures.length) {
        throw new PlatformSchoolProvisioningError("The assigned plan contains an unsupported module configuration.", 409);
      }

      const clearedOverrides = await transaction.schoolFeatureOverride.deleteMany({
        where: { schoolId: school.id, featureId: { in: definitions.map(({ id }) => id) } },
      });
      await writePlatformAuditEvent(transaction, {
        actorId: actor.userId,
        platformMembershipId: actor.platformMembershipId!,
        requestId,
      }, {
        action: "school.modules.plan_entitlements_applied",
        entityType: "School",
        entityId: school.id,
        metadata: {
          planCode: subscription.planVersion.plan.code,
          planVersion: subscription.planVersion.version,
          featureCount: definitions.length,
          clearedOverrideCount: clearedOverrides.count,
        },
      });
      return {
        schoolId: school.id,
        planCode: subscription.planVersion.plan.code,
        enabledFeatureKeys: definitions.map(({ key }) => key),
        clearedOverrideCount: clearedOverrides.count,
      };
    },
    { timeout: 30_000 },
  );
}
