import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import { PrismaClient } from "../../../database/generated/client/client";
import { getServerEnv } from "@arclivo/config/server-env";
import { hashSessionToken, createAuthSession } from "./session.service";
import type { AuthenticatedSession } from "../types/auth-types";

export async function switchActiveBranch(
  rawSessionToken: string,
  branchId: string,
): Promise<AuthenticatedSession | null> {
  const env = getServerEnv();
  if (!env.AUTH_RESOLVER_DATABASE_URL) {
    return null;
  }
  const pool = new Pool({
    connectionString: env.AUTH_RESOLVER_DATABASE_URL,
    max: 5,
    connectionTimeoutMillis: 1500,
    options: "-c timezone=UTC",
  });
  const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });
  try {
    const now = new Date();
    const previous = await prisma.authSession.findUnique({
      where: { tokenHash: hashSessionToken(rawSessionToken) },
    });
    if (
      !previous ||
      !previous.schoolId ||
      !previous.activeMembershipId ||
      previous.revokedAt ||
      previous.expiresAt <= now ||
      previous.absoluteExpiresAt <= now
    ) {
      return null;
    }
    const branchMembership = await prisma.branchMembership.findFirst({
      where: {
        id: branchId,
        membershipId: previous.activeMembershipId,
        schoolId: previous.schoolId,
        isActive: true,
      },
      select: { id: true },
    });
    if (!branchMembership) {
      return null;
    }
    await prisma.authSession.update({
      where: { id: previous.id },
      data: { revokedAt: now, revocationReason: "branch_context_change" },
    });
    return createAuthSession(prisma, {
      userId: previous.userId,
      schoolId: previous.schoolId,
      membershipId: previous.activeMembershipId,
      branchId: branchMembership.id,
      authenticationLevel: "REAUTHENTICATED",
      twoFactorVerifiedAt: previous.twoFactorVerifiedAt ?? undefined,
      idleTimeoutMinutes: env.AUTH_SESSION_IDLE_TIMEOUT_MINUTES,
      absoluteLifetimeHours: env.AUTH_SESSION_ABSOLUTE_LIFETIME_HOURS,
      absoluteExpiresAt: previous.absoluteExpiresAt,
      withRefreshToken: true,
    });
  } finally {
    await prisma.$disconnect();
  }
}
