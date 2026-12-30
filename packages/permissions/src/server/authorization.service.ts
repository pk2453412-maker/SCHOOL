import "server-only";
import { effectivePlan, type SchoolPlan } from "@arclivo/database/school-plan";
import { randomUUID } from "node:crypto";
import Redis from "ioredis";
import { getServerEnv } from "@arclivo/config/server-env";
import { authorizationCacheKey, getCachedValue, type RedisCacheClient } from "@arclivo/cache";
import { getSchoolFeatureEntitlements } from "@arclivo/database/features";
import { getPrismaClient, type Prisma } from "@arclivo/database/client";
import { withTenantTransaction } from "@arclivo/database/tenant";
import { z } from "zod";
import { getPermissionDefinition } from "../registry/permission-registry";
import { evaluateAuthorization } from "../engine/policy-evaluator";
import type {
  AuthorizationDecision,
  AuthorizationGrant,
  AuthorizationScope,
} from "../types/authorization";

export interface VerifiedSchoolActor {
  userId: string;
  schoolId: string | null;
  membershipId: string | null;
  branchMembershipId: string | null;
  twoFactorVerifiedAt: Date | null;
}

const grantSchema = z.object({
  permissionKey: z.string(),
  scopes: z.array(z.enum(["PLATFORM", "SCHOOL", "BRANCH", "CLASS", "SUBJECT", "ASSIGNED", "OWN", "LINKED"])),
  schoolId: z.string().nullable(),
  branchId: z.string().nullable(),
  restrictedResourceIds: z.array(z.string()),
});

const snapshotSchema = z.object({
  policyVersion: z.number().int().positive(),
  grants: z.array(grantSchema),
  denies: z.array(grantSchema),
  requiresTwoFactor: z.boolean(),
  validUntil: z.number().nullable(),
});

type AuthorizationSnapshot = z.infer<typeof snapshotSchema>;

const recentTwoFactorWindowMs = 15 * 60 * 1000;

const globalForAuthorizationRedis = globalThis as typeof globalThis & {
  arclivoAuthorizationRedis?: Redis;
};

function getRedisClient(): Redis | undefined {
  const { REDIS_URL } = getServerEnv();
  if (!REDIS_URL) return undefined;
  if (!globalForAuthorizationRedis.arclivoAuthorizationRedis) {
    globalForAuthorizationRedis.arclivoAuthorizationRedis = new Redis(REDIS_URL, {
      lazyConnect: true,
      connectTimeout: 750,
      maxRetriesPerRequest: 1,
      retryStrategy: () => null,
    });
  }
  return globalForAuthorizationRedis.arclivoAuthorizationRedis;
}

function mapGrant(
  permissionKey: string,
  scopes: AuthorizationScope[],
  schoolId: string,
  branchId: string | null,
  restrictedResourceIds: string[],
): AuthorizationGrant {
  return { permissionKey, scopes, schoolId, branchId, restrictedResourceIds };
}

const extraModules: Record<string, string> = {
  hr: "hr",
  employees: "hr",
  leave: "hr",
  visitors: "front-office",
  procurement: "procurement",
  assets: "assets",
  "school.website": "website-builder",
  "school.cms": "website-builder",
  "school.contact_enquiries": "front-office",
  "school.admission_enquiries": "admissions",
  automation: "automation",
};

function planAllowsPermission(plan: SchoolPlan, key: string) {
  const feature =
    getPermissionDefinition(key)?.featureKey ??
    Object.entries(extraModules).find(([prefix]) => key.startsWith(prefix + "."))?.[1];
  return !feature || plan.features.includes(feature);
}

function roleEnabled(
  plan: SchoolPlan | null,
  role: { id: string; key: string; isSystem: boolean },
) {
  return !plan || plan.roles.includes(role.isSystem ? role.key : role.id);
}

async function loadRoleSnapshot(
  transaction: Prisma.TransactionClient,
  input: { schoolId: string; membershipId: string; policyVersion: number; now: Date },
  plan: SchoolPlan | null = null,
): Promise<AuthorizationSnapshot> {
  const assignments = await transaction.schoolRoleAssignment.findMany({
    where: {
      schoolId: input.schoolId,
      membershipId: input.membershipId,
      status: "ACTIVE",
      OR: [{ expiresAt: null }, { expiresAt: { gt: input.now } }],
      role: { is: {
        context: "SCHOOL",
        isActive: true,
        archivedAt: null,
        OR: [{ schoolId: null }, { schoolId: input.schoolId }],
      } },
    },
    select: {
      id: true,
      role: {
        select: {
          id: true, key: true, isSystem: true,
          requiresTwoFactor: true,
          permissions: {
            select: {
              allowedScopes: true,
              restrictions: true,
              permission: { select: { key: true, status: true } },
            },
          },
        },
      },
      branchId: true,
      startsAt: true,
      expiresAt: true,
      scopes: { select: { scope: true, branchId: true } },
    },
  });

  const grants: AuthorizationGrant[] = [];
  const denies: AuthorizationGrant[] = [];
  let requiresTwoFactor = false;
  let validUntil: number | null = null;
  let activeRole = false;
  for (const assignment of assignments) {
    if (!roleEnabled(plan, assignment.role)) continue;
    if (assignment.startsAt > input.now) {
      const start = assignment.startsAt.getTime();
      validUntil = validUntil === null ? start : Math.min(validUntil, start);
      continue;
    }
    activeRole = true;
    requiresTwoFactor ||= assignment.role.requiresTwoFactor;
    if (
      plan &&
      assignment.role.isSystem &&
      assignment.role.key === "TEACHER" &&
      plan.features.includes("library")
    ) {
      for (const duty of plan.duties) {
        if (
          duty.assignmentId !== assignment.id ||
          (assignment.branchId && duty.branchId !== assignment.branchId)
        )
          continue;
        const eligible = await transaction.branchMembership.findFirst({
          where: {
            schoolId: input.schoolId,
            membershipId: input.membershipId,
            branchId: duty.branchId,
            isActive: true,
            branch: { isActive: true },
            membership: { membershipType: "SCHOOL_EMPLOYEE", status: "ACTIVE" },
          },
          select: { id: true },
        });
        if (!eligible) continue;
        for (const key of duty.actions) {
          const def = getPermissionDefinition(key);
          if (def?.status === "IMPLEMENTED" && def.allowedScopes.includes("BRANCH"))
            grants.push(mapGrant(key, ["BRANCH"], input.schoolId, duty.branchId, []));
        }
      }
    }
    if (assignment.expiresAt) {
      const expiry = assignment.expiresAt.getTime();
      validUntil = validUntil === null ? expiry : Math.min(validUntil, expiry);
    }

    for (const rolePermission of assignment.role.permissions) {
      if (rolePermission.restrictions !== null) continue;
      const permission = getPermissionDefinition(rolePermission.permission.key);
      if (
        !permission ||
        permission.status !== "IMPLEMENTED" ||
        rolePermission.permission.status !== "IMPLEMENTED"
      ) continue;

      const scopeRows = assignment.scopes;
      const assignmentScopeSet = new Set(
        scopeRows.map(({ scope }) => scope as AuthorizationScope),
      );
      let scopes = rolePermission.allowedScopes as AuthorizationScope[];
      if (assignment.branchId) {
        scopes = scopes.filter((scope) => scope !== "SCHOOL");
      }
      if (scopeRows.length > 0) {
        scopes = scopes.filter((scope) => assignmentScopeSet.has(scope));
      }
      scopes = scopes.filter((scope) => permission.allowedScopes.includes(scope));
      if (scopes.length === 0) continue;

      const branchId = assignment.branchId ?? null;
      const restrictedResourceIds = branchId
        ? []
        : scopeRows
            .filter(({ scope, branchId }) => scope === "BRANCH" && typeof branchId === "string")
            .map(({ branchId: scopedBranchId }) => scopedBranchId as string);
      grants.push(mapGrant(permission.key, scopes, input.schoolId, branchId, restrictedResourceIds));
    }
  }

  const overrides = await transaction.permissionOverride.findMany({
    where: {
      schoolId: input.schoolId,
      membershipId: input.membershipId,
      status: "APPROVED",
      revokedAt: null,
      expiresAt: { gt: input.now },
    },
    select: {
      effect: true,
      scope: true,
      branchId: true,
      startsAt: true,
      expiresAt: true,
      permission: { select: { key: true, status: true } },
    },
  });
  for (const override of overrides) {
    if (override.startsAt > input.now) {
      const start = override.startsAt.getTime();
      validUntil = validUntil === null ? start : Math.min(validUntil, start);
      continue;
    }
    const expiry = override.expiresAt.getTime();
    validUntil = validUntil === null ? expiry : Math.min(validUntil, expiry);
    const permission = getPermissionDefinition(override.permission.key);
    const scope = override.scope as AuthorizationScope;
    if (
      permission?.status !== "IMPLEMENTED" ||
      override.permission.status !== "IMPLEMENTED" ||
      !permission.contexts.includes("SCHOOL") ||
      !permission.allowedScopes.includes(scope)
    ) continue;
    const grant = mapGrant(
      permission.key,
      [scope],
      input.schoolId,
      override.branchId,
      [],
    );
    (override.effect === "DENY" ? denies : grants).push(grant);
  }

  return {
    policyVersion: input.policyVersion,
    grants: grants
      .filter((g) => !plan || (activeRole && planAllowsPermission(plan, g.permissionKey)))
      .map((grant) => ({ ...grant, scopes: [...grant.scopes], restrictedResourceIds: [...grant.restrictedResourceIds] })),
    denies: denies.map((grant) => ({ ...grant, scopes: [...grant.scopes], restrictedResourceIds: [...grant.restrictedResourceIds] })),
    requiresTwoFactor,
    validUntil,
  };
}

async function readSnapshot(
  transaction: Prisma.TransactionClient,
  input: { schoolId: string; membershipId: string; policyVersion: number; now: Date },
  plan: SchoolPlan | null,
): Promise<AuthorizationSnapshot> {
  if (plan) return loadRoleSnapshot(transaction, input, plan);
  const env = getServerEnv();
  const redis = getRedisClient();
  if (!redis) return loadRoleSnapshot(transaction, input);

  const key = authorizationCacheKey({
    environment: env.NODE_ENV,
    contextId: input.schoolId,
    membershipId: input.membershipId,
    policyVersion: input.policyVersion,
  });
  const cache: RedisCacheClient = {
    get: (key) => redis.get(key),
    set: (key, value, mode, ttlSeconds) => redis.set(key, value, mode, ttlSeconds),
    del: (key) => redis.del(key),
  };
  const options = {
    key,
    ttlSeconds: 30,
    schema: snapshotSchema,
    load: () => loadRoleSnapshot(transaction, input),
    onCacheError: () => console.warn("Authorization cache unavailable; using current database state."),
  };
  const cached = await getCachedValue(cache, options);
  if (cached.validUntil === null || cached.validUntil > input.now.getTime()) return cached;

  const fresh = await loadRoleSnapshot(transaction, input);
  try {
    await cache.set(key, JSON.stringify(fresh), "EX", 30);
  } catch {
    console.warn("Authorization cache refresh failed; current database state was used.");
  }
  return fresh;
}

function denied(
  permission: string,
  reason: AuthorizationDecision["reason"],
  requestId: string,
): AuthorizationDecision {
  return { allowed: false, reason, permission, policyVersion: 1, requestId };
}

export async function authorizeSchoolPermissionInTransaction(
  transaction: Prisma.TransactionClient,
  input: {
    actor: VerifiedSchoolActor;
    permission: string;
    branchId?: string;
    requestId?: string;
    /** Server-side check for endpoints that restrict every record to the actor's assignment. */
    verifyAssignment?: () => Promise<boolean>;
  },
): Promise<AuthorizationDecision> {
  const requestId = input.requestId ?? randomUUID();
  const definition = getPermissionDefinition(input.permission);
  if (!definition) return denied(input.permission, "unknown_permission", requestId);
  if (definition.status !== "IMPLEMENTED") {
    return denied(input.permission, "permission_not_implemented", requestId);
  }
  const schoolId = input.actor.schoolId;
  const membershipId = input.actor.membershipId;
  if (!schoolId || !membershipId) return denied(input.permission, "missing_context", requestId);

  const now = new Date();
  const membership = await transaction.schoolMembership.findFirst({
    where: { id: membershipId, schoolId, userId: input.actor.userId, status: "ACTIVE" },
    select: { id: true, user: { select: { status: true } } },
  });
  if (membership?.user?.status !== "ACTIVE") {
    return denied(input.permission, "inactive_membership", requestId);
  }
  const school = await transaction.school.findFirst({
    where: { id: schoolId, status: { in: ["ACTIVE", "TRIAL"] } },
    select: { id: true },
  });
  if (!school) return denied(input.permission, "inactive_school", requestId);
  const version = await transaction.authorizationVersion.findUnique({
    where: { schoolId },
    select: { version: true },
  });

  let verifiedBranchId: string | undefined;
  if (input.branchId) {
    const branch = await transaction.branch.findFirst({
      where: { id: input.branchId, schoolId, isActive: true },
      select: { id: true },
    });
    const memberBranch = await transaction.branchMembership.findFirst({
      where: { membershipId, schoolId, branchId: input.branchId, isActive: true },
      select: { branchId: true },
    });
    if (!branch || !memberBranch) return denied(input.permission, "scope_denied", requestId);
    verifiedBranchId = branch.id;
  } else if (input.actor.branchMembershipId) {
    const activeBranch = await transaction.branchMembership.findFirst({
      where: {
        id: input.actor.branchMembershipId,
        membershipId,
        schoolId,
        isActive: true,
      },
      select: { branchId: true },
    });
    if (!activeBranch) return denied(input.permission, "inactive_membership", requestId);
    verifiedBranchId = activeBranch.branchId;
  }

  const policyVersion = version?.version ?? 1;
  const plan = await effectivePlan(transaction, schoolId);
  const snapshot = await readSnapshot(transaction, {
    schoolId,
    membershipId,
    policyVersion,
    now,
  }, plan);
  const featureEnabled = definition.featureKey
    ? plan
      ? plan.features.includes(definition.featureKey)
      : (
          await getSchoolFeatureEntitlements(transaction, {
            schoolId,
            actorId: input.actor.userId,
            actorMembershipId: membershipId,
          })
        ).some((feature) => feature.key === definition.featureKey && feature.enabled)
    : undefined;
  const assigned = input.verifyAssignment && definition.allowedScopes.includes("ASSIGNED")
    ? await input.verifyAssignment()
    : false;

  return evaluateAuthorization({
    permission: input.permission,
    permissionDefinition: definition,
    subject: {
      authenticated: true,
      accountActive: true,
      membershipActive: true,
      schoolActive: true,
      schoolId,
      membershipId,
      context: "SCHOOL",
      twoFactorVerified:
        input.actor.twoFactorVerifiedAt !== null &&
        input.actor.twoFactorVerifiedAt.getTime() <= now.getTime() &&
        now.getTime() - input.actor.twoFactorVerifiedAt.getTime() <= recentTwoFactorWindowMs,
      twoFactorRequired: snapshot.requiresTwoFactor,
      grants: assigned
        ? snapshot.grants.map((grant) => grant.branchId && grant.branchId !== verifiedBranchId
          ? { ...grant, scopes: grant.scopes.filter((scope) => scope !== "ASSIGNED") }
          : grant)
        : snapshot.grants,
      denies: assigned
        ? snapshot.denies.map((deny) => deny.branchId && deny.branchId !== verifiedBranchId
          ? { ...deny, scopes: deny.scopes.filter((scope) => scope !== "ASSIGNED") }
          : deny)
        : snapshot.denies,
    },
    ...(verifiedBranchId || assigned
      ? {
          resource: {
            schoolId,
            branchId: verifiedBranchId,
            ...(assigned ? { assignedMembershipIds: [membershipId] } : {}),
          },
          resourcePolicyVerified: true,
        }
      : {}),
    featureEnabled,
    policyVersion,
    requestId,
  });
}

export async function authorizeSchoolPermission(input: {
  actor: VerifiedSchoolActor;
  permission: string;
  branchId?: string;
  requestId?: string;
}): Promise<AuthorizationDecision> {
  const requestId = input.requestId ?? randomUUID();
  if (!input.actor.schoolId || !input.actor.membershipId) {
    return denied(input.permission, "missing_context", requestId);
  }
  const prisma = getPrismaClient();
  return withTenantTransaction(
    prisma,
    {
      schoolId: input.actor.schoolId,
      actorId: input.actor.userId,
      actorMembershipId: input.actor.membershipId,
    },
    (transaction) => authorizeSchoolPermissionInTransaction(transaction, { ...input, requestId }),
  );
}

export async function canDelegatePermission(input: {
  actor: VerifiedSchoolActor;
  permission: string;
  scope: AuthorizationScope;
  branchId?: string;
}): Promise<boolean> {
  const definition = getPermissionDefinition(input.permission);
  if (!definition || definition.status !== "IMPLEMENTED" || !definition.delegable) return false;
  if (input.scope === "PLATFORM" || ["CLASS", "SUBJECT", "ASSIGNED", "OWN", "LINKED"].includes(input.scope)) {
    return false;
  }
  if (!definition.allowedScopes.includes(input.scope)) return false;
  const result = await authorizeSchoolPermission({
    actor: input.actor,
    permission: input.permission,
    branchId: input.scope === "BRANCH" ? input.branchId : undefined,
  });
  if (!result.allowed || !result.scope) return false;
  if (input.scope === "SCHOOL") return result.scope === "SCHOOL";
  return result.scope === "SCHOOL" || result.scope === "BRANCH";
}

export async function canDelegatePermissionInTransaction(
  transaction: Prisma.TransactionClient,
  input: {
    actor: VerifiedSchoolActor;
    permission: string;
    scope: AuthorizationScope;
    branchId?: string;
  },
): Promise<boolean> {
  const definition = getPermissionDefinition(input.permission);
  if (!definition || definition.status !== "IMPLEMENTED" || !definition.delegable) return false;
  if (input.scope === "PLATFORM" || ["CLASS", "SUBJECT", "ASSIGNED", "OWN", "LINKED"].includes(input.scope)) {
    return false;
  }
  if (!definition.allowedScopes.includes(input.scope)) return false;
  const result = await authorizeSchoolPermissionInTransaction(transaction, {
    actor: input.actor,
    permission: input.permission,
    branchId: input.scope === "BRANCH" ? input.branchId : undefined,
  });
  if (!result.allowed || !result.scope) return false;
  if (input.scope === "SCHOOL") return result.scope === "SCHOOL";
  return result.scope === "SCHOOL" || result.scope === "BRANCH";
}

export async function getEffectivePermissionsInTransaction(
  transaction: Prisma.TransactionClient,
  actor: VerifiedSchoolActor,
): Promise<AuthorizationGrant[]> {
  const schoolId = actor.schoolId;
  const membershipId = actor.membershipId;
  if (!schoolId || !membershipId) return [];
  const membership = await transaction.schoolMembership.findFirst({
    where: { id: membershipId, schoolId, userId: actor.userId, status: "ACTIVE" },
    select: { id: true, user: { select: { status: true } } },
  });
  if (!membership || membership.user.status !== "ACTIVE") return [];
  const school = await transaction.school.findFirst({
    where: { id: schoolId, status: { in: ["ACTIVE", "TRIAL"] } },
    select: { id: true },
  });
  if (!school) return [];
  const version = await transaction.authorizationVersion.findUnique({
    where: { schoolId },
    select: { version: true },
  });
  const snapshot = await readSnapshot(transaction, {
    schoolId,
    membershipId,
    policyVersion: version?.version ?? 1,
    now: new Date(),
  }, await effectivePlan(transaction, schoolId));
  return snapshot.grants
    .map((grant) => ({
      ...grant,
      scopes: grant.scopes.filter((scope) => scope === "SCHOOL" || scope === "BRANCH"),
    }))
    .filter((grant) => grant.scopes.length > 0);
}

export async function getEffectivePermissions(actor: VerifiedSchoolActor): Promise<AuthorizationGrant[]> {
  if (!actor.schoolId || !actor.membershipId) return [];
  const prisma = getPrismaClient();
  return withTenantTransaction(
    prisma,
    {
      schoolId: actor.schoolId,
      actorId: actor.userId,
      actorMembershipId: actor.membershipId,
    },
    (transaction) => getEffectivePermissionsInTransaction(transaction, actor),
  );
}

export interface SchoolAuthorizationSummary {
  planVersion?: number;
  policyVersion: number;
  requiresTwoFactor: boolean;
  roleIds: string[];
  roleKeys: string[];
  roleNames: string[];
  grants: AuthorizationGrant[];
  scopedGrants?: AuthorizationGrant[];
  scopedDenies?: AuthorizationGrant[];
  denies: AuthorizationGrant[];
  enabledFeatures: string[];
}

export async function getEffectiveSchoolAuthorizationSummaryInTransaction(
  transaction: Prisma.TransactionClient,
  actor: VerifiedSchoolActor,
): Promise<SchoolAuthorizationSummary> {
  const empty: SchoolAuthorizationSummary = {
    policyVersion: 1,
    requiresTwoFactor: false,
    roleIds: [],
    roleKeys: [],
    roleNames: [],
    grants: [],
    scopedGrants: [],
    denies: [],
    enabledFeatures: [],
  };
  const schoolId = actor.schoolId;
  const membershipId = actor.membershipId;
  if (!schoolId || !membershipId) return empty;
  const now = new Date();
  const membership = await transaction.schoolMembership.findFirst({
    where: { id: membershipId, schoolId, userId: actor.userId, status: "ACTIVE" },
    select: { id: true, user: { select: { status: true } } },
  });
  if (!membership || membership.user.status !== "ACTIVE") return empty;
  const school = await transaction.school.findFirst({
    where: { id: schoolId, status: { in: ["ACTIVE", "TRIAL", "SUSPENDED"] } },
    select: { id: true, status: true },
  });
  if (!school) return empty;
  const version = await transaction.authorizationVersion.findUnique({
    where: { schoolId },
    select: { version: true },
  });
  const activeAssignments = await transaction.schoolRoleAssignment.findMany({
    where: {
      schoolId,
      membershipId,
      status: "ACTIVE",
      startsAt: { lte: now },
      OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
      role: {
        is: {
          context: "SCHOOL",
          isActive: true,
          archivedAt: null,
          OR: [{ schoolId: null }, { schoolId }],
        },
      },
    },
    select: {
      role: { select: { id: true, key: true, displayName: true, isSystem: true } },
    },
  });
  const plan = await effectivePlan(transaction, schoolId);
  const entitlements = await getSchoolFeatureEntitlements(transaction, {
    schoolId,
    actorId: actor.userId,
    actorMembershipId: membershipId,
  }, plan);
  const policyVersion = version?.version ?? 1;
  const snapshot = await readSnapshot(transaction, {
    schoolId,
    membershipId,
    policyVersion,
    now,
  }, plan);

  const roleMap = new Map<string, { id: string; key: string; displayName: string }>();
  for (const row of activeAssignments) {
    if (roleEnabled(plan, row.role)) roleMap.set(row.role.id, row.role);
  }

  return {
    policyVersion,
    requiresTwoFactor: snapshot.requiresTwoFactor,
    planVersion: plan?.version,
    roleIds: [...roleMap.values()].map((r) => r.id),
    roleKeys: [...roleMap.values()].map((r) => r.key),
    roleNames: [...roleMap.values()].map((r) => r.displayName),
    grants: snapshot.grants
      .map((grant) => ({
        ...grant,
        scopes: grant.scopes.filter((scope) => scope === "SCHOOL" || scope === "BRANCH"),
      }))
      .filter((grant) => grant.scopes.length > 0),
    scopedGrants: snapshot.grants
      .map((grant) => ({
        ...grant,
        scopes: grant.scopes.filter(
          (scope) =>
            scope === "OWN" ||
            scope === "LINKED" ||
            scope === "ASSIGNED" ||
            scope === "CLASS" ||
            scope === "SUBJECT",
        ),
      }))
      .filter((grant) => grant.scopes.length > 0),
    scopedDenies: snapshot.denies.filter((deny) =>
      deny.scopes.some((scope) => scope !== "SCHOOL" && scope !== "BRANCH"),
    ),
    denies: snapshot.denies
      .map((deny) => ({
        ...deny,
        scopes: deny.scopes.filter((scope) => scope === "SCHOOL" || scope === "BRANCH"),
      }))
      .filter((deny) => deny.scopes.length > 0),
    enabledFeatures: entitlements.filter((f) => f.enabled).map((f) => f.key),
  };
}

export async function getEffectiveSchoolAuthorizationSummary(
  actor: VerifiedSchoolActor,
): Promise<SchoolAuthorizationSummary> {
  if (!actor.schoolId || !actor.membershipId) {
    return {
      policyVersion: 1,
      requiresTwoFactor: false,
      roleIds: [],
      roleKeys: [],
      roleNames: [],
      grants: [],
      scopedGrants: [],
      denies: [],
      enabledFeatures: [],
    };
  }
  const prisma = getPrismaClient();
  return withTenantTransaction(
    prisma,
    {
      schoolId: actor.schoolId,
      actorId: actor.userId,
      actorMembershipId: actor.membershipId,
    },
    (transaction) => getEffectiveSchoolAuthorizationSummaryInTransaction(transaction, actor),
  );
}
