import type { Prisma } from "../../generated/client/client";
import { z } from "zod";

export const libraryActions = [
  "library.view",
  "library.issue",
  "library.return",
  "library.manage_books",
] as const;
const keys = z
  .array(z.string().min(1).max(100))
  .max(500)
  .refine((items) => new Set(items).size === items.length);
export const selectionSchema = z
  .object({
    features: keys,
    roleLimits: z
      .record(z.string().min(1).max(100), z.number().int().positive().max(1000000))
      .optional(),
    customRoles: z
      .array(
        z
          .object({
            id: z.uuid(),
            name: z.string().trim().min(2).max(80),
            permissions: z
              .array(z.string().min(1).max(120))
              .min(1)
              .max(250)
              .refine((values) => new Set(values).size === values.length),
          })
          .strict(),
      )
      .max(500)
      .optional(),
    responsibilities: z
      .array(
        z
          .object({
            id: z.uuid(),
            membershipId: z.uuid(),
            branchId: z.uuid(),
            role: z.string().min(1).max(100),
          })
          .strict(),
      )
      .max(5000)
      .optional(),
    roles: keys.refine((items) => items.includes("SCHOOL_OWNER")),
    duties: z
      .array(
        z
          .object({
            assignmentId: z.uuid(),
            branchId: z.uuid(),
            actions: z
              .array(z.enum(libraryActions))
              .min(1)
              .max(4)
              .refine((a) => a.includes("library.view") && new Set(a).size === a.length),
          })
          .strict(),
      )
      .max(500),
  })
  .strict();
export type Selection = z.infer<typeof selectionSchema>;
export type PlanRole = NonNullable<Selection["customRoles"]>[number];
export type Responsibility = NonNullable<Selection["responsibilities"]>[number];
export type SchoolPlan = Selection & { version: number };

// These operations already exist independently of the billing catalog.
export const operationalFeatures: Record<string, string> = {
  hr: "HR",
  "front-office": "Front office",
  procurement: "Procurement",
  assets: "Assets",
};
export const roleRequirements: Record<string, string> = {
  BRANCH_ADMIN: "multi-branch-management",
  TEACHER: "teacher-management",
  CLASS_TEACHER: "teacher-management",
  EXAMINATION_CONTROLLER: "examinations",
  LIBRARIAN: "library",
  ACCOUNTANT: "fees",
  HR_MANAGER: "hr",
  RECEPTIONIST: "front-office",
  FRONT_OFFICE_STAFF: "front-office",
  ADMISSION_MANAGER: "admissions",
  WEBSITE_MANAGER: "website-builder",
  TRANSPORT_MANAGER: "transport",
  TRANSPORT_DRIVER: "transport",
  BUS_ATTENDANT: "transport",
  HOSTEL_WARDEN: "hostel",
  INVENTORY_MANAGER: "inventory",
  INVENTORY_CLERK: "inventory",
  PROCUREMENT_MANAGER: "procurement",
  ASSET_MANAGER: "assets",
  STUDENT: "student-management",
  PARENT: "student-management",
};
export function eligibleRoleKeys(plan: Selection, features: string[]) {
  return plan.roles.filter(
    (key) => !roleRequirements[key] || features.includes(roleRequirements[key]!),
  );
}
export function subscriptionEligible(
  sub: {
    status: string;
    currentPeriodStart: Date;
    currentPeriodEnd: Date;
    trialEndsAt: Date | null;
    graceEndsAt: Date | null;
  } | null,
  now = new Date(),
) {
  if (!sub || sub.currentPeriodStart > now) return false;
  if (sub.status === "ACTIVE") return sub.currentPeriodEnd > now;
  if (sub.status === "TRIALING") return !!sub.trialEndsAt && sub.trialEndsAt > now;
  return sub.status === "GRACE_PERIOD" && !!sub.graceEndsAt && sub.graceEndsAt > now;
}
export async function readSchoolPlan(
  tx: Prisma.TransactionClient,
  schoolId: string,
): Promise<SchoolPlan | null> {
  const [row] = await tx.$queryRaw<Array<{ selection: unknown; version: number }>>`
  SELECT selection - 'storage' AS selection, version FROM school_access_plans WHERE school_id=${schoolId}::uuid`;
  return row ? { ...selectionSchema.parse(row.selection), version: row.version } : null;
}

// Resolve the ceiling again on every request, including after billing changes.
export async function effectivePlan(tx: Prisma.TransactionClient, schoolId: string) {
  const plan = await readSchoolPlan(tx, schoolId);
  if (!plan) return null;
  const subscription = await tx.schoolSubscription.findFirst({
    where: {
      schoolId,
      status: { in: ["TRIALING", "ACTIVE", "PAST_DUE", "GRACE_PERIOD", "PENDING_PAYMENT"] },
    },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    select: {
      status: true,
      currentPeriodStart: true,
      currentPeriodEnd: true,
      trialEndsAt: true,
      graceEndsAt: true,
      planVersion: { select: { configuration: true } },
    },
  });
  // Keep legacy defaults only for schools that have never subscribed.
  if (
    !subscriptionEligible(subscription) &&
    (subscription ||
      (await tx.schoolSubscription.findFirst({
        where: { schoolId },
        select: { id: true },
      })))
  ) {
    return { ...plan, features: [], roles: ["SCHOOL_OWNER"] };
  }
  const config = subscription?.planVersion.configuration as { features?: unknown } | null;
  const paid =
    subscriptionEligible(subscription) && Array.isArray(config?.features) ? config.features : [];
  const definitions = await tx.featureDefinition.findMany({
    select: { key: true, defaultEnabled: true },
  });
  const allowed = new Set(
    definitions.filter((d) => d.defaultEnabled || paid.includes(d.key)).map((d) => d.key),
  );
  for (const key of Object.keys(operationalFeatures))
    if (!definitions.some((d) => d.key === key)) allowed.add(key);
  if (!plan.features.includes("website-builder") || !allowed.has("website-builder"))
    allowed.delete("custom-domains");
  const features = plan.features.filter((key) => allowed.has(key));
  return { ...plan, features, roles: eligibleRoleKeys(plan, features) };
}

export async function planRoleFilter(
  tx: Prisma.TransactionClient,
  schoolId: string,
): Promise<Prisma.RoleWhereInput> {
  const plan = await effectivePlan(tx, schoolId);
  return plan
    ? {
        AND: [
          {
            OR: [
              { isSystem: true, schoolId: null, key: { in: plan.roles } },
              {
                isCustom: true,
                schoolId,
                id: { in: plan.roles.filter((k) => z.uuid().safeParse(k).success) },
              },
            ],
          },
        ],
      }
    : {};
}

// Friendly preflight for invitations and school role management. The database trigger
// repeats this check under the plan lock at the actual assignment write.
export async function roleAtCapacity(
  tx: Prisma.TransactionClient,
  schoolId: string,
  roleKey: string,
  membershipId?: string,
) {
  const plan = await readSchoolPlan(tx, schoolId);
  const max = plan?.roleLimits?.[roleKey];
  if (max === undefined) return false;
  const role = z.uuid().safeParse(roleKey).success
    ? { schoolId, id: roleKey, isCustom: true }
    : { schoolId: null, key: roleKey, isSystem: true };
  const seats = await tx.schoolRoleAssignment.groupBy({
    by: ["membershipId"],
    where: {
      schoolId,
      status: "ACTIVE",
      role: { ...role, context: "SCHOOL" },
      OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
      ...(membershipId ? { membershipId: { not: membershipId } } : {}),
    },
  });
  return seats.length >= max;
}
