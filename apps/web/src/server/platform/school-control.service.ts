import "server-only";
import { readStorageCapacity } from "@/server/school/storage-quota";
import { effectivePlan } from "@arclivo/database/school-plan";
import { Prisma } from "@arclivo/database/client";
import { writePlatformAuditEvent } from "@arclivo/database/audit";
import type { VerifiedPlatformActor } from "@arclivo/permissions/server";
import { z } from "zod";
import { companyTransaction } from "./company-access";
import { PlatformReportingError } from "./platform-reporting.service";

type Transaction = Prisma.TransactionClient;

export function schoolControl<T>(
  actor: VerifiedPlatformActor,
  rawSchoolId: string,
  permission: string,
  load: (tx: Transaction, schoolId: string, membershipId: string) => Promise<T>,
) {
  const id = z.uuid().safeParse(rawSchoolId);
  if (!id.success) throw new PlatformReportingError("The school identifier is invalid.", "INVALID_INPUT");
  return companyTransaction(actor, permission, async (tx, membershipId) => {
    // Establish selected-school scope only after company permission has been checked.
    await tx.$queryRaw`SELECT set_config('app.current_platform_school_id', ${id.data}, true),
      set_config('app.current_school_id', ${id.data}, true)`;
    return load(tx, id.data, membershipId);
  });
}

export async function lockSchool(tx: Transaction, schoolId: string) {
  const [school] = await tx.$queryRaw<Array<{ status: string; name: string }>>`
    SELECT status::text, name FROM schools WHERE id = ${schoolId}::uuid FOR UPDATE
  `;
  if (!school) throw new PlatformReportingError("School not found.", "INVALID_INPUT");
  return school;
}

const optionalText = (size: number) => z.string().trim().max(size).transform((value) => value || null);
const email = z.string().trim().max(254).refine((value) => !value || z.email().safeParse(value).success, "Enter a valid official email.")
  .transform((value) => value || null);
export const schoolTypes = ["PUBLIC", "PRIVATE", "CHARTER", "INTERNATIONAL", "OTHER"] as const;
const profileInput = z.object({
  name: z.string().trim().min(2).max(200),
  legalName: optionalText(240), schoolType: z.enum(schoolTypes).nullable(),
  educationBoard: optionalText(160), registrationNumber: optionalText(100), affiliationNumber: optionalText(100),
  email, phone: optionalText(40), addressLine1: optionalText(200), addressLine2: optionalText(200),
  city: optionalText(120), stateProvince: optionalText(120), postalCode: optionalText(24),
  district: optionalText(120), udise: z.string().trim().regex(/^(?:\d{11})?$/).transform((value) => value || null),
  medium: optionalText(80), shortName: optionalText(80),
  version: z.iso.datetime({ offset: true }),
}).strict();

export function getSchoolControlProfile(actor: VerifiedPlatformActor, schoolId: string) {
  return schoolControl(actor, schoolId, "platform.schools.view", async (tx, id) => {
    const [school, [metadata]] = await Promise.all([
      tx.school.findUnique({ where: { id }, select: {
        name: true, status: true, defaultTimezone: true, defaultLanguage: true, defaultCurrency: true, updatedAt: true,
        profile: { select: {
          legalName: true, schoolType: true, educationBoard: true, registrationNumber: true, affiliationNumber: true,
          email: true, phone: true, addressLine1: true, addressLine2: true, city: true, stateProvince: true, postalCode: true,
        } },
      } }),
      tx.$queryRaw<Array<{ district: string | null; udise: string | null; medium: string | null; short_name: string | null; demo_expires_at: Date | null }>>`
        SELECT district, udise, medium, short_name, demo_expires_at FROM company_school_management WHERE school_id = ${id}::uuid
      `,
    ]);
    return school ? { ...school, metadata } : null;
  });
}

export function updateSchoolControlProfile(actor: VerifiedPlatformActor, schoolId: string, input: unknown) {
  const parsed = profileInput.safeParse(input);
  if (!parsed.success) throw new PlatformReportingError(parsed.error.issues[0]?.message ?? "Check the profile fields.", "INVALID_INPUT");
  const { name, district, udise, medium, shortName, version, ...profile } = parsed.data;
  return schoolControl(actor, schoolId, "platform.schools.manage", async (tx, id, membershipId) => {
    const school = await lockSchool(tx, id);
    if (school.status === "ARCHIVED") throw new PlatformReportingError("Restore this school before editing its profile.", "INVALID_INPUT");
    if (udise) {
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended('arclivo:udise:' || ${udise}, 0))`;
      const [{ exists }] = await tx.$queryRaw<Array<{ exists: boolean }>>`SELECT public.company_school_udise_taken(${udise}, ${id}::uuid) AS exists`;
      if (exists) throw new PlatformReportingError("This UDISE code is already assigned to another school.", "INVALID_INPUT");
    }
    const updated = await tx.school.updateMany({ where: { id, updatedAt: new Date(version) }, data: { name, updatedAt: new Date() } });
    if (!updated.count) throw new PlatformReportingError("This profile changed while you were editing. Refresh before saving.", "INVALID_INPUT");
    const previousContact = await tx.schoolProfile.findUnique({ where: { schoolId: id }, select: { email: true, phone: true } });
    const contactChanged = (previousContact?.email ?? null) !== profile.email || (previousContact?.phone ?? null) !== profile.phone;
    await tx.schoolProfile.upsert({ where: { schoolId: id }, create: { schoolId: id, ...profile }, update: profile });
    await tx.$executeRaw`
      INSERT INTO company_school_management (school_id, district, udise, medium, short_name)
      VALUES (${id}::uuid, ${district}, ${udise}, ${medium}, ${shortName})
      ON CONFLICT (school_id) DO UPDATE SET district = EXCLUDED.district, udise = EXCLUDED.udise,
        medium = EXCLUDED.medium, short_name = EXCLUDED.short_name,
        onboarding = CASE WHEN ${contactChanged} THEN company_school_management.onboarding || '{"contactVerified": false}'::jsonb
          ELSE company_school_management.onboarding END
    `;
    await writePlatformAuditEvent(tx, { actorId: actor.userId, platformMembershipId: membershipId }, {
      action: "school.profile.updated", entityType: "School", entityId: id,
      metadata: { nameChanged: school.name !== name, contactChanged, schoolCodePreserved: true },
    });
    return { updated: true };
  });
}

export function getSchoolControlAccounts(actor: VerifiedPlatformActor, schoolId: string) {
  return schoolControl(actor, schoolId, "platform.schools.owners.view", async (tx, id) => {
    const roles = ["SCHOOL_OWNER", "SCHOOL_ADMIN", "BRANCH_ADMIN"];
    const records = await tx.schoolRoleAssignment.findMany({
      where: { schoolId: id, role: { key: { in: roles } } },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 100,
      select: {
        id: true, status: true, startsAt: true, expiresAt: true, createdAt: true,
        role: { select: { displayName: true, key: true } },
        membership: { select: { status: true, user: { select: {
          displayName: true, email: true, phone: true, status: true, emailVerifiedAt: true, lastLoginAt: true,
        } } } },
        branch: { select: { name: true } },
      },
    });
    const plan = await effectivePlan(tx, id);
    return { rows: records, inviteRoles: roles.filter(key => !plan || plan.roles.includes(key)) };
  });
}

export function getSchoolControlUsage(actor: VerifiedPlatformActor, schoolId: string) {
  return schoolControl(actor, schoolId, "platform.analytics.view", async (tx, id) => {
    const [students, active, employees, teachers, parents, branches, storage, pages, subscription] = await Promise.all([
      tx.student.count({ where: { schoolId: id, archivedAt: null } }),
      tx.student.count({ where: { schoolId: id, status: "ACTIVE", archivedAt: null } }),
      tx.employee.count({ where: { schoolId: id, archivedAt: null } }),
      tx.employee.count({ where: { schoolId: id, archivedAt: null, isTeacher: true } }),
      tx.schoolMembership.count({ where: { schoolId: id, membershipType: "PARENT", status: "ACTIVE" } }),
      tx.branch.count({ where: { schoolId: id, isActive: true } }),
      tx.fileAsset.aggregate({ where: { schoolId: id, lifecycleStatus: { in: ["UPLOADING", "ACTIVE"] } }, _sum: { sizeBytes: true }, _count: { _all: true } }),
      tx.websitePage.count({ where: { schoolId: id, status: { not: "ARCHIVED" } } }),
      tx.schoolSubscription.findFirst({ where: { schoolId: id }, orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        select: { planVersion: { select: { configuration: true, plan: { select: { code: true } } } } } }),
    ]);
    const config = subscription?.planVersion.configuration;
    const raw = config && typeof config === "object" && !Array.isArray(config) ? config.limits : null;
    const limits: Record<string, unknown> = raw && typeof raw === "object" && !Array.isArray(raw) ? { ...raw } : {};
    const capacity = await readStorageCapacity(tx, id);
    limits.storageBytes = capacity.limitBytes;
    return { students, active, employees, teachers, parents, branches, files: storage._count._all,
      storedBytes: storage._sum.sizeBytes ?? 0n, reservedBytes: BigInt(capacity.reservedBytes), pages, limits, plan: subscription?.planVersion.plan.code };
  });
}
