import "server-only";
import { randomUUID, createHash } from "node:crypto";
import { z } from "zod";
import { isSchoolDemoWorkspace } from "./school-demo-environment";
import { getPrismaClient } from "@arclivo/database/client";
import { withPlatformTransaction } from "@arclivo/database/tenant";
import { invalidateDashboardCacheForSchool } from "@/server/dashboard/dashboard.service";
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

const previewSetup = z.object({
  district: z.string().trim().max(120).optional(), shortName: z.string().trim().max(80).optional(),
  medium: z.string().trim().max(80).optional(), udise: z.string().regex(/^\d{11}$/).optional(),
  ownerName: z.string().trim().max(200).optional(), ownerEmail: z.email().max(254).optional(),
  adminName: z.string().trim().max(200).optional(), adminEmail: z.email().max(254).optional(),
  billingIntent: z.enum(["Review later", "Trial", "Paid"]).optional(), planPreference: z.string().trim().max(40).optional(),
  trialDays: z.string().regex(/^(?:[1-9]\d{0,2})$/).refine((value) => Number(value) <= 365).optional(),
  requestedModules: z.array(z.string().trim().min(1).max(80)).max(100).optional(),
  moduleNotes: z.string().trim().max(500).optional(),
  existingSite: z.url({ protocol: /^https?$/ }).max(500).optional(),
  applicationName: z.string().trim().max(200).optional(),
  acquisition: z.enum(["DIRECT", "SALES_ENQUIRY", "DEMO", "PARTNER", "CAMPAIGN", "REFERRAL", "OTHER"]).optional(),
  salesReference: z.string().trim().max(128).optional(),
}).strict();
const withSetup = z.object({ idempotencyKey: z.string(), school: z.unknown(), academicSession: z.unknown(), setup: previewSetup.optional() }).strict();

const activationInputSchema = z.object({
  reason: z.string().trim().min(5).max(500),
}).strict();

function isUniqueConstraintError(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === "P2002";
}

export async function createPlatformSchool(
  actor: VerifiedPlatformActor,
  input: unknown,
  demo?: { dataset: "empty" | "school-roster"; days: number },
): Promise<ProvisionedSchool> {
  if (!actor.platformMembershipId) {
    throw new PlatformSchoolProvisioningError("A verified platform membership is required.", 403);
  }
  if (demo && !isSchoolDemoWorkspace()) throw new PlatformSchoolProvisioningError("Demo provisioning requires the isolated workspace.", 403);
  const { setup, ...request } = withSetup.parse(input);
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
        if (setup?.requestedModules?.length) {
          const keys = [...new Set(setup.requestedModules)];
          const found = await transaction.featureDefinition.count({ where: { key: { in: keys } } });
          if (found !== keys.length) throw new PlatformSchoolProvisioningError("Review the selected modules. The feature catalog changed.", 400);
        }
        if (setup?.udise) {
          await transaction.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended('arclivo:udise:' || ${setup.udise}, 0))`;
        }
        const result = await provisionSchoolInTransaction(transaction, request, {
          actorId: actor.userId,
          platformMembershipId: actor.platformMembershipId!,
        });
        if (setup) {
          const { district, udise, medium, shortName, ...intake } = setup;
          if (udise) {
            const [duplicate] = await transaction.$queryRaw<Array<{ exists: boolean }>>`
              SELECT public.company_school_udise_taken(${udise}, ${result.schoolId}::uuid) AS exists
            `;
            if (duplicate?.exists) throw new PlatformSchoolProvisioningError("This UDISE code already belongs to another school.", 409);
          }
          const fingerprint = createHash("sha256").update(JSON.stringify(demo ? { setup, demo } : setup)).digest("hex");
          const [stored] = await transaction.$queryRaw<Array<{ fingerprint: string | null }>>`
            SELECT onboarding->>'intakeFingerprint' AS fingerprint FROM company_school_management WHERE school_id = ${result.schoolId}::uuid
          `;
          if (stored?.fingerprint && stored.fingerprint !== fingerprint) {
            throw new PlatformSchoolProvisioningError("This request key was already used with different onboarding information.", 409);
          }
          const created = await transaction.$executeRaw`
            INSERT INTO company_school_management (school_id,district,udise,medium,short_name,demo_expires_at,onboarding)
            VALUES (${result.schoolId}::uuid,${district ?? null},${udise ?? null},${medium ?? null},${shortName ?? null},
              ${demo ? new Date(Date.now() + demo.days * 86_400_000) : null},
              ${JSON.stringify({ intake, intakeFingerprint: fingerprint })}::jsonb)
            ON CONFLICT (school_id) DO NOTHING
          `;
          if (created && demo?.dataset === "school-roster") {
            const campus = await transaction.branch.findFirstOrThrow({
              where: { schoolId: result.schoolId, isPrimary: true }, select: { id: true },
            });
            const date = new Date("2026-04-01T00:00:00Z");
            await transaction.student.createMany({ data: ["Aster", "Birch", "Cedar", "Dove", "Elm", "Fern"].map((name, index) => ({
              schoolId: result.schoolId, firstName: name, lastName: "Example", preferredDisplayName: name + " Example",
              normalizedName: (name + " Example").toLowerCase(), admissionNumber: "DEMO-ST-" + (index + 1),
              admissionDate: date, currentBranchId: campus.id, createdByUserId: actor.userId,
            })) });
            await transaction.employee.createMany({ data: ["Hazel", "Ivy"].map((name, index) => ({
              schoolId: result.schoolId, firstName: name, lastName: "Example", displayName: name + " Example",
              normalizedName: (name + " Example").toLowerCase(), employeeCode: "DEMO-EM-" + (index + 1),
              isTeacher: index === 0, categoryKey: index === 0 ? "TEACHING" : "NON_TEACHING",
              joiningDate: date, currentBranchId: campus.id, createdByUserId: actor.userId,
            })) });
          }
        }
        await transaction.$executeRaw`
          DELETE FROM company_school_drafts WHERE membership_id = ${actor.platformMembershipId}::uuid AND payload->>'key' = ${request.idempotencyKey}
        `;
        return result;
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
  const result = await withPlatformTransaction(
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

      await transaction.$queryRaw`SELECT set_config('app.current_school_id', ${schoolId.data}, true)`;
      await transaction.$queryRaw`SELECT id FROM schools WHERE id = ${schoolId.data}::uuid FOR UPDATE`;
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
          subscriptions: {
            where: { currentPeriodStart: { lte: new Date() }, OR: [
              { status: "ACTIVE", currentPeriodEnd: { gt: new Date() } },
              { status: "TRIALING", trialEndsAt: { gt: new Date() } },
            ] },
            orderBy: [{ createdAt: "desc" }, { id: "desc" }],
            select: { id: true, status: true },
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
                  startsAt: { lte: new Date() },
                  OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
                  role: { key: "SCHOOL_OWNER", context: "SCHOOL", isActive: true, archivedAt: null },
                },
              },
            },
            select: { id: true },
            take: 1,
          },
        },
      });
      if (!school) throw new PlatformSchoolProvisioningError("School not found.", 404);
      if (school.status === "ACTIVE" || school.status === "TRIAL" && school.subscriptions[0]?.status === "TRIALING") {
        return { schoolId: school.id, schoolCode: school.schoolCode, status: school.status, alreadyActive: true };
      }
      if (school.status !== "PENDING" && school.status !== "TRIAL") {
        throw new PlatformSchoolProvisioningError("Only a pending school or an operating trial can be activated.", 409);
      }
      if (
        school.provisioningRecord?.status !== "COMPLETED" ||
        school.branches.length === 0 ||
        school.academicSessions.length === 0 ||
        school.subscriptions.length === 0 ||
        school.schoolMemberships.length === 0
      ) {
        throw new PlatformSchoolProvisioningError(
          "Complete the school owner, campus, academic session, and valid subscription before activation.",
          409,
        );
      }

      const activated = await transaction.school.update({
        where: { id: school.id },
        data: { status: school.subscriptions[0]?.status === "TRIALING" ? "TRIAL" : "ACTIVE" },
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
  await invalidateDashboardCacheForSchool(schoolId.data).catch(() => 0);
  return result;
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
  const result = await withPlatformTransaction(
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
        permission: "platform.schools.features.manage",
        requestId,
      });
      if (!decision.allowed || decision.scope !== "PLATFORM") {
        throw new PlatformSchoolProvisioningError("Your platform role cannot configure school modules.", 403);
      }

      await transaction.$queryRaw`SELECT set_config('app.current_school_id', ${schoolId.data}, true)`;
      await transaction.$queryRaw`SELECT id FROM schools WHERE id = ${schoolId.data}::uuid FOR UPDATE`;
      const now = new Date();
      const school = await transaction.school.findUnique({
        where: { id: schoolId.data },
        select: {
          id: true,
          status: true,
          subscriptions: {
            where: { currentPeriodStart: { lte: now }, OR: [
              { status: "TRIALING", trialEndsAt: { gt: now } }, { status: "ACTIVE", currentPeriodEnd: { gt: now } },
            ] },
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
      if (["ARCHIVED", "INACTIVE", "SUSPENDED"].includes(school.status)) throw new PlatformSchoolProvisioningError("Restore the school before configuring modules.", 409);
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
  await invalidateDashboardCacheForSchool(schoolId.data).catch(() => 0);
  return result;
}
