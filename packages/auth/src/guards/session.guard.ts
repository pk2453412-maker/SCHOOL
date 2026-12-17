import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import { PrismaClient } from "../../../database/generated/client/client";
import { getServerEnv } from "@arclivo/config/server-env";
import { hashSessionToken, verifyMobileAccessToken } from "../services/session.service";
import { getActivePlatformRoleTwoFactorRequirement } from "../services/platform-role-security";

export interface CurrentAuthSession {
  sessionId: string;
  userId: string;
  schoolId: string | null;
  membershipId: string | null;
  platformMembershipId: string | null;
  branchId: string | null;
  branchMembershipId: string | null;
  authenticationLevel: "PASSWORD" | "TWO_FACTOR" | "REAUTHENTICATED";
  twoFactorVerifiedAt: Date | null;
  expiresAt: Date;
  absoluteExpiresAt: Date;
  userStatus: "INVITED" | "PENDING_VERIFICATION" | "ACTIVE" | "LOCKED" | "SUSPENDED" | "INACTIVE" | "ARCHIVED";
  deviceId?: string | null;
  deviceType?: "WEB" | "ANDROID" | "IOS" | null;
  deviceKeyId?: string | null;
}

const sessionInclude = {
  user: { select: { status: true } },
  school: { select: { status: true } },
  membership: { select: { id: true, userId: true, status: true } },
  branch: { select: { membershipId: true, branchId: true, isActive: true } },
  platformMembership: { select: { id: true, userId: true, status: true } },
  device: { select: { id: true, deviceType: true, deviceKeyId: true } },
} as const;

const globalForAuthResolver = globalThis as typeof globalThis & {
  arclivoAuthResolver?: { connectionString: string; prisma: PrismaClient };
};

function getAuthResolverPrismaClient(): PrismaClient | null {
  const connectionString = getServerEnv().AUTH_RESOLVER_DATABASE_URL;
  if (!connectionString) return null;

  const existing = globalForAuthResolver.arclivoAuthResolver;
  if (existing?.connectionString === connectionString) return existing.prisma;

  const pool = new Pool({
    connectionString,
    max: 10,
    connectionTimeoutMillis: 10_000,
    idleTimeoutMillis: 30_000,
    options: "-c timezone=UTC",
  });
  pool.on("error", () => {
    console.error("Auth resolver PostgreSQL pool reported a connection error.");
  });

  const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });
  globalForAuthResolver.arclivoAuthResolver = { connectionString, prisma };

  if (existing) void existing.prisma.$disconnect().catch(() => {});
  return prisma;
}

function isTransientDatabaseConnectionError(error: unknown): boolean {
  if (!error || typeof error !== "object" || !("code" in error)) return false;
  const code = (error as { code?: unknown }).code;
  return code === "P1001" || code === "P1002" || code === "P1017";
}

async function retryTransientDatabaseConnection<T>(operation: () => Promise<T>): Promise<T> {
  try {
    return await operation();
  } catch (error) {
    if (!isTransientDatabaseConnectionError(error)) throw error;
    await new Promise((resolve) => setTimeout(resolve, 100));
    return operation();
  }
}

async function validateAndTouchSession(
  prisma: PrismaClient,
  session: Awaited<ReturnType<typeof prisma.authSession.findUnique<{ where: { id: string }; include: typeof sessionInclude }>>>,
): Promise<CurrentAuthSession | null> {
  const env = getServerEnv();
  const now = new Date();
  if (
    !session ||
    session.revokedAt ||
    session.expiresAt <= now ||
    session.absoluteExpiresAt <= now ||
    session.user.status !== "ACTIVE"
  ) {
    return null;
  }
  if (session.schoolId) {
    if (
      !session.activeMembershipId ||
      !session.membership ||
      session.membership.id !== session.activeMembershipId ||
      session.membership.userId !== session.userId ||
      session.membership.status !== "ACTIVE" ||
      session.activePlatformMembershipId !== null ||
      !session.school ||
      !["ACTIVE", "TRIAL"].includes(session.school.status)
    ) {
      return null;
    }
    if (
      session.activeBranchId &&
      (!session.branch ||
        !session.branch.isActive ||
        session.branch.membershipId !== session.activeMembershipId)
    ) {
      return null;
    }
  } else {
    if (
      !session.activePlatformMembershipId ||
      !session.platformMembership ||
      session.platformMembership.id !== session.activePlatformMembershipId ||
      session.platformMembership.userId !== session.userId ||
      session.platformMembership.status !== "ACTIVE" ||
      session.activeMembershipId !== null ||
      session.activeBranchId !== null
    ) {
      return null;
    }

    const roleSecurity = await getActivePlatformRoleTwoFactorRequirement(
      prisma,
      session.userId,
      session.activePlatformMembershipId,
    );
    if (!roleSecurity.hasActiveRole) return null;
    if (
      roleSecurity.requiresTwoFactor &&
      (!session.twoFactorVerifiedAt || !["TWO_FACTOR", "REAUTHENTICATED"].includes(session.authenticationLevel))
    ) {
      return null;
    }
    if (session.authenticationLevel === "TWO_FACTOR" && !roleSecurity.requiresTwoFactor) {
      return null;
    }
    if (
      ["TWO_FACTOR", "REAUTHENTICATED"].includes(session.authenticationLevel) &&
      !session.twoFactorVerifiedAt
    ) {
      return null;
    }
  }

  const nextExpiresAt = new Date(
    now.getTime() + env.AUTH_SESSION_IDLE_TIMEOUT_MINUTES * 60_000,
  );
  await prisma.authSession.update({
    where: { id: session.id },
    data: {
      lastActivityAt: now,
      expiresAt: nextExpiresAt,
    },
  });

  return {
    sessionId: session.id,
    userId: session.userId,
    schoolId: session.schoolId,
    membershipId: session.activeMembershipId,
    platformMembershipId: session.activePlatformMembershipId,
    branchId: session.branch?.branchId ?? null,
    branchMembershipId: session.activeBranchId,
    authenticationLevel: session.authenticationLevel,
    twoFactorVerifiedAt: session.twoFactorVerifiedAt,
    expiresAt: nextExpiresAt,
    absoluteExpiresAt: session.absoluteExpiresAt,
    userStatus: session.user.status,
    deviceId: session.device?.id ?? null,
    deviceType: session.device?.deviceType ?? null,
    deviceKeyId: session.device?.deviceKeyId ?? null,
  };
}

export async function getAuthSessionFromRawToken(rawToken: string): Promise<CurrentAuthSession | null> {
  const prisma = getAuthResolverPrismaClient();
  if (!prisma) return null;

  return retryTransientDatabaseConnection(async () => {
    const session = await prisma.authSession.findUnique({
      where: { tokenHash: hashSessionToken(rawToken) },
      include: sessionInclude,
    });
    return await validateAndTouchSession(prisma, session);
  });
}

export async function getAuthSessionFromBearerToken(
  rawBearerToken: string,
): Promise<CurrentAuthSession | null> {
  const claims = await verifyMobileAccessToken(rawBearerToken);
  if (!claims) {
    return null;
  }

  const prisma = getAuthResolverPrismaClient();
  if (!prisma) return null;

  return retryTransientDatabaseConnection(async () => {
    const session = await prisma.authSession.findUnique({
      where: { id: claims.sessionId },
      include: sessionInclude,
    });
    if (
      !session ||
      session.userId !== claims.userId ||
      (session.schoolId ?? null) !== claims.schoolId ||
      (session.activeMembershipId ?? null) !== claims.membershipId ||
      (session.activePlatformMembershipId ?? null) !== claims.platformMembershipId
    ) {
      return null;
    }
    return await validateAndTouchSession(prisma, session);
  });
}
