import "server-only";
import { randomUUID } from "node:crypto";
import Redis from "ioredis";
import { getServerEnv } from "@arclivo/config/server-env";
import { authorizationCacheKey, getCachedValue, type RedisCacheClient } from "@arclivo/cache";
import { getPrismaClient, type Prisma } from "@arclivo/database/client";
import { withPlatformTransaction } from "@arclivo/database/tenant";
import { z } from "zod";
import { evaluateAuthorization } from "../engine/policy-evaluator";
import { activePlatformRoleKeys } from "../registry/role-registry";
import { getPermissionDefinition } from "../registry/permission-registry";
import type {
  AuthorizationDecision,
  AuthorizationGrant,
  AuthorizationScope,
} from "../types/authorization";

export interface VerifiedPlatformActor {
  userId: string;
  platformMembershipId: string | null;
  twoFactorVerifiedAt: Date | null;
}

const platformGrantSchema = z.object({
  permissionKey: z.string(),
  scopes: z.array(z.literal("PLATFORM")),
  schoolId: z.null(),
  branchId: z.null(),
  restrictedResourceIds: z.array(z.string()),
});

const platformSnapshotSchema = z.object({
  policyVersion: z.number().int().positive(),
  grants: z.array(platformGrantSchema),
  denies: z.array(platformGrantSchema),
  requiresTwoFactor: z.boolean(),
  validUntil: z.number().nullable(),
});

type PlatformSnapshot = z.infer<typeof platformSnapshotSchema>;
const recentTwoFactorWindowMs = 15 * 60 * 1000;

const globalForPlatformAuthorizationRedis = globalThis as typeof globalThis & {
  arclivoPlatformAuthorizationRedis?: Redis;
};

function getRedisClient(): Redis | undefined {
  const { REDIS_URL } = getServerEnv();
  if (!REDIS_URL) return undefined;
  if (!globalForPlatformAuthorizationRedis.arclivoPlatformAuthorizationRedis) {
    globalForPlatformAuthorizationRedis.arclivoPlatformAuthorizationRedis = new Redis(REDIS_URL, {
      lazyConnect: true,
      connectTimeout: 750,
      maxRetriesPerRequest: 1,
      retryStrategy: () => null,
    });
  }
  return globalForPlatformAuthorizationRedis.arclivoPlatformAuthorizationRedis;
}

async function loadPlatformSnapshot(
  transaction: Prisma.TransactionClient,
  input: { platformMembershipId: string; policyVersion: number; now: Date },
): Promise<PlatformSnapshot> {
  const assignments = await transaction.platformRoleAssignment.findMany({
    where: {
      membershipId: input.platformMembershipId,
      status: "ACTIVE",
      revokedAt: null,
      OR: [{ expiresAt: null }, { expiresAt: { gt: input.now } }],
      role: { is: { context: "PLATFORM", schoolId: null, key: { in: [...activePlatformRoleKeys] }, isSystem: true, isActive: true, archivedAt: null } },
    },
    select: {
      role: {
        select: {
          requiresTwoFactor: true,
          permissions: {
            select: {
              allowedScopes: true,
              permission: { select: { key: true, status: true } },
            },
          },
        },
      },
      startsAt: true,
      expiresAt: true,
    },
  });

  const grants: AuthorizationGrant[] = [];
  let requiresTwoFactor = false;
  let validUntil: number | null = null;
  for (const assignment of assignments) {
    if (assignment.startsAt > input.now) {
      const start = assignment.startsAt.getTime();
      validUntil = validUntil === null ? start : Math.min(validUntil, start);
      continue;
    }
    requiresTwoFactor ||= assignment.role.requiresTwoFactor;
    if (assignment.expiresAt) {
      const expiry = assignment.expiresAt.getTime();
      validUntil = validUntil === null ? expiry : Math.min(validUntil, expiry);
    }
    for (const rolePermission of assignment.role.permissions) {
      const permission = getPermissionDefinition(rolePermission.permission.key);
      if (
        permission?.status !== "IMPLEMENTED" ||
        rolePermission.permission.status !== "IMPLEMENTED" ||
        !permission.contexts.includes("PLATFORM") ||
        !rolePermission.allowedScopes.includes("PLATFORM")
      ) continue;
      grants.push({
        permissionKey: permission.key,
        scopes: ["PLATFORM"],
        schoolId: null,
        branchId: null,
        restrictedResourceIds: [],
      });
    }
  }
  return {
    policyVersion: input.policyVersion,
    grants: grants.map((grant) => ({
      permissionKey: grant.permissionKey,
      scopes: ["PLATFORM"] as ["PLATFORM"],
      schoolId: null,
      branchId: null,
      restrictedResourceIds: [...grant.restrictedResourceIds],
    })),
    denies: [],
    requiresTwoFactor,
    validUntil,
  };
}

async function readPlatformSnapshot(
  transaction: Prisma.TransactionClient,
  input: { platformMembershipId: string; policyVersion: number; now: Date },
): Promise<PlatformSnapshot> {
  const redis = getRedisClient();
  if (!redis) return loadPlatformSnapshot(transaction, input);
  const key = authorizationCacheKey({
    environment: getServerEnv().NODE_ENV,
    contextId: "platform-company-roles",
    membershipId: input.platformMembershipId,
    policyVersion: input.policyVersion,
  });
  const cache: RedisCacheClient = {
    get: (cacheKey) => redis.get(cacheKey),
    set: (cacheKey, value, mode, ttlSeconds) => redis.set(cacheKey, value, mode, ttlSeconds),
    del: (cacheKey) => redis.del(cacheKey),
  };
  const cached = await getCachedValue(cache, {
    key,
    ttlSeconds: 30,
    schema: platformSnapshotSchema,
    load: () => loadPlatformSnapshot(transaction, input),
    onCacheError: () => console.warn("Platform authorization cache unavailable; using current database state."),
  });
  if (cached.validUntil === null || cached.validUntil > input.now.getTime()) return cached;
  const fresh = await loadPlatformSnapshot(transaction, input);
  try {
    await cache.set(key, JSON.stringify(fresh), "EX", 30);
  } catch {
    console.warn("Platform authorization cache refresh failed; current database state was used.");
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

export async function authorizePlatformPermissionInTransaction(
  transaction: Prisma.TransactionClient,
  input: {
    actor: VerifiedPlatformActor;
    permission: string;
    requestId?: string;
    /** Persisted authorization time of a server-scheduled action. Never set from request input. */
    scheduledAuthorizationTime?: Date;
  },
): Promise<AuthorizationDecision> {
  const requestId = input.requestId ?? randomUUID();
  const definition = getPermissionDefinition(input.permission);
  if (!definition) return denied(input.permission, "unknown_permission", requestId);
  if (definition.status !== "IMPLEMENTED") {
    return denied(input.permission, "permission_not_implemented", requestId);
  }
  const platformMembershipId = input.actor.platformMembershipId;
  if (!platformMembershipId) return denied(input.permission, "missing_context", requestId);

  const now = new Date();
  const [membership, version] = await Promise.all([
    transaction.platformMembership.findFirst({
      where: {
        id: platformMembershipId,
        userId: input.actor.userId,
        status: "ACTIVE",
        user: { status: "ACTIVE" },
      },
      select: { id: true },
    }),
    transaction.authorizationVersion.findUnique({
      where: { scopeKey: "PLATFORM" },
      select: { version: true },
    }),
  ]);
  if (!membership) return denied(input.permission, "inactive_membership", requestId);

  if (!version) throw new Error("Platform authorization version is not initialized");
  const policyVersion = version.version;
  const factorReference = input.scheduledAuthorizationTime ?? now;
  const snapshot = await readPlatformSnapshot(transaction, {
    platformMembershipId,
    policyVersion,
    now,
  });
  return evaluateAuthorization({
    permission: input.permission,
    permissionDefinition: definition,
    subject: {
      authenticated: true,
      accountActive: true,
      membershipActive: true,
      schoolActive: true,
      schoolId: null,
      membershipId: platformMembershipId,
      context: "PLATFORM",
      twoFactorVerified:
        input.actor.twoFactorVerifiedAt !== null &&
        factorReference.getTime() <= now.getTime() &&
        input.actor.twoFactorVerifiedAt.getTime() <= factorReference.getTime() &&
        factorReference.getTime() - input.actor.twoFactorVerifiedAt.getTime() <= recentTwoFactorWindowMs,
      twoFactorRequired: snapshot.requiresTwoFactor,
      grants: snapshot.grants,
      denies: snapshot.denies,
    },
    policyVersion,
    requestId,
  });
}

export async function authorizePlatformPermission(input: {
  actor: VerifiedPlatformActor;
  permission: string;
  requestId?: string;
}): Promise<AuthorizationDecision> {
  const requestId = input.requestId ?? randomUUID();
  if (!input.actor.platformMembershipId) {
    return denied(input.permission, "missing_context", requestId);
  }
  return withPlatformTransaction(
    getPrismaClient(),
    {
      userId: input.actor.userId,
      platformMembershipId: input.actor.platformMembershipId,
      requestId,
    },
    (transaction) => authorizePlatformPermissionInTransaction(transaction, { ...input, requestId }),
  );
}

export async function getEffectivePlatformPermissionsInTransaction(
  transaction: Prisma.TransactionClient,
  actor: VerifiedPlatformActor,
): Promise<AuthorizationGrant[]> {
  if (!actor.platformMembershipId) return [];
  const [membership, version] = await Promise.all([
    transaction.platformMembership.findFirst({
      where: {
        id: actor.platformMembershipId,
        userId: actor.userId,
        status: "ACTIVE",
        user: { status: "ACTIVE" },
      },
      select: { id: true },
    }),
    transaction.authorizationVersion.findUnique({
      where: { scopeKey: "PLATFORM" },
      select: { version: true },
    }),
  ]);
  if (!membership) return [];
  if (!version) throw new Error("Platform authorization version is not initialized");
  const snapshot = await readPlatformSnapshot(transaction, {
    platformMembershipId: actor.platformMembershipId,
    policyVersion: version.version,
    now: new Date(),
  });
  return snapshot.grants;
}

export async function getEffectivePlatformPermissions(
  actor: VerifiedPlatformActor,
): Promise<AuthorizationGrant[]> {
  if (!actor.platformMembershipId) return [];
  return withPlatformTransaction(
    getPrismaClient(),
    { userId: actor.userId, platformMembershipId: actor.platformMembershipId },
    (transaction) => getEffectivePlatformPermissionsInTransaction(transaction, actor),
  );
}

export async function canDelegatePlatformPermissionInTransaction(
  transaction: Prisma.TransactionClient,
  input: {
    actor: VerifiedPlatformActor;
    permission: string;
    scope: AuthorizationScope;
  },
): Promise<boolean> {
  const definition = getPermissionDefinition(input.permission);
  if (
    !definition ||
    definition.status !== "IMPLEMENTED" ||
    !definition.delegable ||
    input.scope !== "PLATFORM" ||
    !definition.allowedScopes.includes(input.scope)
  ) return false;
  return (await authorizePlatformPermissionInTransaction(transaction, {
    actor: input.actor,
    permission: input.permission,
  })).allowed;
}
