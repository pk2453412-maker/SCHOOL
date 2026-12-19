import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import { PrismaClient } from "../../../database/generated/client/client";
import { getServerEnv } from "@arclivo/config/server-env";
import { createAuthSession, hashSessionToken, recordAuthAuditLog } from "./session.service";
import type { AuthenticatedSession } from "../types/auth-types";

export interface AvailableSchoolWorkspace {
  schoolId: string;
  schoolName: string;
  schoolCode: string;
  schoolSlug: string;
  schoolStatus: string;
  logoAssetId: string | null;
  membershipId: string;
  membershipType: string;
  membershipStatus: string;
  roleNames: string[];
  isCurrent: boolean;
}

export interface UserActiveSessionSummary {
  id: string;
  schoolId: string | null;
  schoolName: string | null;
  authenticationLevel: string;
  ipAddress: string | null;
  userAgent: string | null;
  deviceType: string | null;
  deviceName: string | null;
  createdAt: string;
  lastActivityAt: string;
  expiresAt: string;
  isCurrent: boolean;
}

const globalForAuthWorkspace = globalThis as typeof globalThis & {
  arclivoAuthWorkspace?: { connectionString: string; prisma: PrismaClient };
};

function getSharedAuthWorkspacePrisma(): PrismaClient | null {
  const env = getServerEnv();
  if (!env.AUTH_RESOLVER_DATABASE_URL) {
    return null;
  }
  const existing = globalForAuthWorkspace.arclivoAuthWorkspace;
  if (existing?.connectionString === env.AUTH_RESOLVER_DATABASE_URL) {
    return existing.prisma;
  }
  const pool = new Pool({
    connectionString: env.AUTH_RESOLVER_DATABASE_URL,
    max: 5,
    connectionTimeoutMillis: 5000,
    idleTimeoutMillis: 30_000,
    options: "-c timezone=UTC",
  });
  pool.on("error", () => {
    console.error("Auth workspace pool encountered a client error.");
  });
  const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });
  globalForAuthWorkspace.arclivoAuthWorkspace = {
    connectionString: env.AUTH_RESOLVER_DATABASE_URL,
    prisma,
  };
  return prisma;
}

function getAuthPrisma(): PrismaClient | null {
  const env = getServerEnv();
  if (!env.AUTH_RESOLVER_DATABASE_URL) {
    return null;
  }
  const pool = new Pool({
    connectionString: env.AUTH_RESOLVER_DATABASE_URL,
    max: 5,
    connectionTimeoutMillis: 5000,
    options: "-c timezone=UTC",
  });
  pool.on("error", () => {
    console.error("Auth workspace pool encountered a client error.");
  });
  return new PrismaClient({ adapter: new PrismaPg(pool) });
}

export async function listUserSchoolWorkspacesByUserId(
  userId: string,
  currentSchoolId: string | null,
): Promise<AvailableSchoolWorkspace[]> {
  const prisma = getSharedAuthWorkspacePrisma();
  if (!prisma) return [];
  const now = new Date();
  const memberships = await prisma.schoolMembership.findMany({
    where: {
      userId,
      status: "ACTIVE",
      school: { status: { in: ["ACTIVE", "TRIAL", "SUSPENDED"] } },
    },
    orderBy: [{ createdAt: "asc" }],
    select: {
      id: true,
      schoolId: true,
      membershipType: true,
      status: true,
      school: {
        select: {
          id: true,
          name: true,
          schoolCode: true,
          slug: true,
          status: true,
          profile: { select: { logoAssetId: true } },
        },
      },
      roleAssignments: {
        where: {
          status: "ACTIVE",
          startsAt: { lte: now },
          OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
        },
        select: { role: { select: { displayName: true } } },
      },
    },
  });

  return memberships.map((m) => ({
    schoolId: m.school.id,
    schoolName: m.school.name,
    schoolCode: m.school.schoolCode,
    schoolSlug: m.school.slug,
    schoolStatus: m.school.status,
    logoAssetId: m.school.profile?.logoAssetId ?? null,
    membershipId: m.id,
    membershipType: m.membershipType,
    membershipStatus: m.status,
    roleNames: [...new Set(m.roleAssignments.map((r) => r.role.displayName))],
    isCurrent: m.schoolId === currentSchoolId,
  }));
}

export async function listUserSchoolWorkspaces(
  rawSessionToken: string,
): Promise<AvailableSchoolWorkspace[]> {
  const prisma = getSharedAuthWorkspacePrisma();
  if (!prisma) return [];
  try {
    const now = new Date();
    const current = await prisma.authSession.findUnique({
      where: { tokenHash: hashSessionToken(rawSessionToken) },
      select: {
        userId: true,
        schoolId: true,
        revokedAt: true,
        expiresAt: true,
        absoluteExpiresAt: true,
        user: { select: { status: true } },
      },
    });
    if (
      !current ||
      current.revokedAt ||
      current.expiresAt <= now ||
      current.absoluteExpiresAt <= now ||
      current.user.status !== "ACTIVE"
    ) {
      return [];
    }
    return listUserSchoolWorkspacesByUserId(current.userId, current.schoolId);
  } catch {
    return [];
  }
}

async function performSchoolWorkspaceSwitch(
  prisma: PrismaClient,
  where: { tokenHash: string } | { id: string },
  targetSchoolId: string,
): Promise<AuthenticatedSession | null> {
  const env = getServerEnv();
  const now = new Date();
  const previous = await prisma.authSession.findUnique({
    where,
    include: {
      user: { select: { status: true } },
      device: { select: { deviceType: true, deviceName: true, deviceKeyId: true } },
    },
  });
  if (
    !previous ||
    !previous.schoolId ||
    !previous.activeMembershipId ||
    previous.revokedAt ||
    previous.expiresAt <= now ||
    previous.absoluteExpiresAt <= now ||
    previous.user.status !== "ACTIVE"
  ) {
    return null;
  }

  const targetMembership = await prisma.schoolMembership.findFirst({
    where: {
      userId: previous.userId,
      schoolId: targetSchoolId,
      status: "ACTIVE",
      school: { status: { in: ["ACTIVE", "TRIAL"] } },
    },
    select: {
      id: true,
      schoolId: true,
      branches: {
        where: { isActive: true, branch: { isActive: true } },
        orderBy: [{ isPrimary: "desc" }, { createdAt: "asc" }],
        select: { id: true, isPrimary: true },
      },
    },
  });

  if (!targetMembership) {
    await recordAuthAuditLog(prisma, {
      schoolId: previous.schoolId,
      actorId: previous.userId,
      action: "workspace.school.switch_rejected",
      entityType: "school_membership",
      entityId: targetSchoolId,
      metadata: { reason: "unauthorized_or_inactive_target" },
    });
    return null;
  }

  const primaryBranch =
    targetMembership.branches.find((b) => b.isPrimary) ?? targetMembership.branches[0];

  await prisma.authSession.update({
    where: { id: previous.id },
    data: { revokedAt: now, revocationReason: "school_workspace_switch" },
  });

  const nextSession = await createAuthSession(prisma, {
    userId: previous.userId,
    schoolId: targetMembership.schoolId,
    membershipId: targetMembership.id,
    branchId: primaryBranch?.id,
    deviceType: previous.device?.deviceType ?? "WEB",
    deviceName: previous.device?.deviceName ?? undefined,
    deviceKeyId: previous.device?.deviceKeyId,
    ipAddress: previous.ipAddress ?? undefined,
    userAgent: previous.userAgent ?? undefined,
    authenticationLevel: "REAUTHENTICATED",
    twoFactorVerifiedAt: previous.twoFactorVerifiedAt ?? undefined,
    idleTimeoutMinutes: env.AUTH_SESSION_IDLE_TIMEOUT_MINUTES,
    absoluteLifetimeHours: env.AUTH_SESSION_ABSOLUTE_LIFETIME_HOURS,
    absoluteExpiresAt: previous.absoluteExpiresAt,
    withRefreshToken: Boolean(previous.refreshTokenHash),
  });

  await recordAuthAuditLog(prisma, {
    schoolId: targetMembership.schoolId,
    actorId: previous.userId,
    action: "workspace.school.switched",
    entityType: "auth_session",
    entityId: nextSession.sessionId,
    metadata: { previousSchoolId: previous.schoolId, targetSchoolId: targetMembership.schoolId },
  });

  return nextSession;
}

export async function switchActiveSchoolWorkspace(
  rawSessionToken: string,
  targetSchoolId: string,
): Promise<AuthenticatedSession | null> {
  const prisma = getAuthPrisma();
  if (!prisma) return null;
  try {
    return await performSchoolWorkspaceSwitch(
      prisma,
      { tokenHash: hashSessionToken(rawSessionToken) },
      targetSchoolId,
    );
  } finally {
    await prisma.$disconnect();
  }
}

export async function switchActiveSchoolWorkspaceBySessionId(
  sessionId: string,
  targetSchoolId: string,
): Promise<AuthenticatedSession | null> {
  const prisma = getAuthPrisma();
  if (!prisma) return null;
  try {
    return await performSchoolWorkspaceSwitch(prisma, { id: sessionId }, targetSchoolId);
  } finally {
    await prisma.$disconnect();
  }
}

async function performSchoolBranchSwitch(
  prisma: PrismaClient,
  where: { tokenHash: string } | { id: string },
  branchId: string | null,
): Promise<{ session: AuthenticatedSession; branchId: string | null } | null> {
  const env = getServerEnv();
  const now = new Date();
  const previous = await prisma.authSession.findUnique({
    where,
    include: {
      user: { select: { status: true } },
      device: { select: { deviceType: true, deviceName: true, deviceKeyId: true } },
    },
  });
  if (
    !previous ||
    !previous.schoolId ||
    !previous.activeMembershipId ||
    previous.revokedAt ||
    previous.expiresAt <= now ||
    previous.absoluteExpiresAt <= now ||
    previous.user.status !== "ACTIVE"
  ) {
    return null;
  }

  let nextBranchMembershipId: string | undefined;
  let resolvedBranchId: string | null = null;

  if (branchId !== null) {
    const branchMembership = await prisma.branchMembership.findFirst({
      where: {
        branchId,
        membershipId: previous.activeMembershipId,
        schoolId: previous.schoolId,
        isActive: true,
        branch: { isActive: true },
      },
      select: { id: true, branchId: true },
    });
    if (!branchMembership) {
      await recordAuthAuditLog(prisma, {
        schoolId: previous.schoolId,
        actorId: previous.userId,
        action: "workspace.branch.switch_rejected",
        entityType: "branch",
        entityId: branchId,
        metadata: { reason: "unauthorized_or_inactive_branch" },
      });
      return null;
    }
    nextBranchMembershipId = branchMembership.id;
    resolvedBranchId = branchMembership.branchId;
  }

  await prisma.authSession.update({
    where: { id: previous.id },
    data: { revokedAt: now, revocationReason: "branch_context_change" },
  });

  const nextSession = await createAuthSession(prisma, {
    userId: previous.userId,
    schoolId: previous.schoolId,
    membershipId: previous.activeMembershipId,
    branchId: nextBranchMembershipId,
    deviceType: previous.device?.deviceType ?? "WEB",
    deviceName: previous.device?.deviceName ?? undefined,
    deviceKeyId: previous.device?.deviceKeyId,
    ipAddress: previous.ipAddress ?? undefined,
    userAgent: previous.userAgent ?? undefined,
    authenticationLevel: "REAUTHENTICATED",
    twoFactorVerifiedAt: previous.twoFactorVerifiedAt ?? undefined,
    idleTimeoutMinutes: env.AUTH_SESSION_IDLE_TIMEOUT_MINUTES,
    absoluteLifetimeHours: env.AUTH_SESSION_ABSOLUTE_LIFETIME_HOURS,
    absoluteExpiresAt: previous.absoluteExpiresAt,
    withRefreshToken: Boolean(previous.refreshTokenHash),
  });

  await recordAuthAuditLog(prisma, {
    schoolId: previous.schoolId,
    branchId: resolvedBranchId ?? undefined,
    actorId: previous.userId,
    action: "workspace.branch.switched",
    entityType: "auth_session",
    entityId: nextSession.sessionId,
    metadata: { mode: resolvedBranchId ? "SINGLE_BRANCH" : "ALL_AUTHORIZED" },
  });

  return { session: nextSession, branchId: resolvedBranchId };
}

export async function switchActiveSchoolBranch(
  rawSessionToken: string,
  branchId: string | null,
): Promise<{ session: AuthenticatedSession; branchId: string | null } | null> {
  const prisma = getAuthPrisma();
  if (!prisma) return null;
  try {
    return await performSchoolBranchSwitch(
      prisma,
      { tokenHash: hashSessionToken(rawSessionToken) },
      branchId,
    );
  } finally {
    await prisma.$disconnect();
  }
}

export async function switchActiveSchoolBranchBySessionId(
  sessionId: string,
  branchId: string | null,
): Promise<{ session: AuthenticatedSession; branchId: string | null } | null> {
  const prisma = getAuthPrisma();
  if (!prisma) return null;
  try {
    return await performSchoolBranchSwitch(prisma, { id: sessionId }, branchId);
  } finally {
    await prisma.$disconnect();
  }
}

async function performListUserActiveSessions(
  prisma: PrismaClient,
  where: { tokenHash: string } | { id: string },
): Promise<UserActiveSessionSummary[]> {
  const now = new Date();
  const current = await prisma.authSession.findUnique({
    where,
    select: { id: true, userId: true, revokedAt: true, expiresAt: true, absoluteExpiresAt: true },
  });
  if (
    !current ||
    current.revokedAt ||
    current.expiresAt <= now ||
    current.absoluteExpiresAt <= now
  ) {
    return [];
  }

  const sessions = await prisma.authSession.findMany({
    where: {
      userId: current.userId,
      revokedAt: null,
      expiresAt: { gt: now },
      absoluteExpiresAt: { gt: now },
    },
    orderBy: { lastActivityAt: "desc" },
    take: 25,
    select: {
      id: true,
      schoolId: true,
      authenticationLevel: true,
      ipAddress: true,
      userAgent: true,
      createdAt: true,
      lastActivityAt: true,
      expiresAt: true,
      school: { select: { name: true } },
      device: { select: { deviceType: true, deviceName: true } },
    },
  });

  return sessions.map((s) => ({
    id: s.id,
    schoolId: s.schoolId,
    schoolName: s.school?.name ?? null,
    authenticationLevel: s.authenticationLevel,
    ipAddress: s.ipAddress,
    userAgent: s.userAgent ? s.userAgent.slice(0, 120) : null,
    deviceType: s.device?.deviceType ?? "WEB",
    deviceName: s.device?.deviceName ?? null,
    createdAt: s.createdAt.toISOString(),
    lastActivityAt: s.lastActivityAt.toISOString(),
    expiresAt: s.expiresAt.toISOString(),
    isCurrent: s.id === current.id,
  }));
}

export async function listUserActiveSessions(
  rawSessionToken: string,
): Promise<UserActiveSessionSummary[]> {
  const prisma = getAuthPrisma();
  if (!prisma) return [];
  try {
    return await performListUserActiveSessions(prisma, {
      tokenHash: hashSessionToken(rawSessionToken),
    });
  } finally {
    await prisma.$disconnect();
  }
}

export async function listUserActiveSessionsBySessionId(
  sessionId: string,
): Promise<UserActiveSessionSummary[]> {
  const prisma = getAuthPrisma();
  if (!prisma) return [];
  try {
    return await performListUserActiveSessions(prisma, { id: sessionId });
  } finally {
    await prisma.$disconnect();
  }
}

async function performRevokeOwnAuthSession(
  prisma: PrismaClient,
  where: { tokenHash: string } | { id: string },
  targetSessionId: string,
): Promise<boolean> {
  const now = new Date();
  const current = await prisma.authSession.findUnique({
    where,
    select: { id: true, userId: true, revokedAt: true, expiresAt: true, absoluteExpiresAt: true },
  });
  if (
    !current ||
    current.revokedAt ||
    current.expiresAt <= now ||
    current.absoluteExpiresAt <= now ||
    current.id === targetSessionId
  ) {
    return false;
  }
  const result = await prisma.authSession.updateMany({
    where: {
      id: targetSessionId,
      userId: current.userId,
      revokedAt: null,
    },
    data: {
      revokedAt: now,
      revocationReason: "user_revoked_from_security_settings",
    },
  });
  return result.count > 0;
}

export async function revokeOwnAuthSession(
  rawSessionToken: string,
  targetSessionId: string,
): Promise<boolean> {
  const prisma = getAuthPrisma();
  if (!prisma) return false;
  try {
    return await performRevokeOwnAuthSession(
      prisma,
      { tokenHash: hashSessionToken(rawSessionToken) },
      targetSessionId,
    );
  } finally {
    await prisma.$disconnect();
  }
}

export async function revokeOwnAuthSessionBySessionId(
  sessionId: string,
  targetSessionId: string,
): Promise<boolean> {
  const prisma = getAuthPrisma();
  if (!prisma) return false;
  try {
    return await performRevokeOwnAuthSession(prisma, { id: sessionId }, targetSessionId);
  } finally {
    await prisma.$disconnect();
  }
}
