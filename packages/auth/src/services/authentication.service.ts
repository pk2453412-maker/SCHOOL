import "server-only";
import { createHash, randomUUID } from "node:crypto";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import { PrismaClient } from "../../../database/generated/client/client";
import { getServerEnv } from "@arclivo/config/server-env";
import { AccountSecurityError, AuthenticationError, ChallengeRequiredError } from "../errors/auth-errors";
import { loginInputSchema } from "../validations/auth.validations";
import { verifyPassword } from "./password.service";
import { createAuthSession, createOpaqueToken } from "./session.service";
import { getActivePlatformRoleTwoFactorRequirement } from "./platform-role-security";
import type { AuthenticatedSession } from "../types/auth-types";

function getAuthPrisma(): PrismaClient {
  const env = getServerEnv();
  if (!env.AUTH_RESOLVER_DATABASE_URL) {
    throw new Error("AUTH_RESOLVER_DATABASE_URL is not configured");
  }
  const pool = new Pool({
    connectionString: env.AUTH_RESOLVER_DATABASE_URL,
    max: 5,
    connectionTimeoutMillis: 10_000,
    options: "-c timezone=UTC",
  });
  return new PrismaClient({ adapter: new PrismaPg(pool) });
}

function normalizeIdentifier(identifier: string): string {
  return identifier.trim().toLowerCase();
}

export interface LoginResult {
  session?: AuthenticatedSession;
  challengeToken?: string;
}

export async function authenticateLogin(input: unknown, request: {
  ipAddress?: string;
  userAgent?: string;
}): Promise<LoginResult> {
  let stage = "parse-input";
  const parsed = loginInputSchema.parse(input);
  let env: ReturnType<typeof getServerEnv>;
  let prisma: PrismaClient | null = null;
  try {
    stage = "resolve-configuration";
    env = getServerEnv();
    stage = "create-database-client";
    prisma = getAuthPrisma();
    stage = "resolve-account";
    const normalizedIdentifier = normalizeIdentifier(parsed.identifier);

    let schoolId: string | null = null;
    let platformMembershipId: string | null = null;
    let membership:
      | {
          id: string;
          schoolId: string;
          userId: string;
          status: "INVITED" | "ACTIVE" | "SUSPENDED" | "INACTIVE" | "ARCHIVED";
          branches: Array<{ id: string; isPrimary: boolean }>;
        }
      | null = null;

    if (parsed.context === "school") {
      let school = null;
      if (parsed.schoolCode) {
        school = await prisma.school.findFirst({
          where: { schoolCode: parsed.schoolCode, status: { in: ["TRIAL", "ACTIVE", "PENDING"] } },
          select: { id: true, status: true },
        });
      } else if (parsed.hostname) {
        const hostname = parsed.hostname.trim().replace(/\.$/, "").toLowerCase();
        const domain = await prisma.domain.findFirst({
          where: {
            hostname,
            isActive: true,
            OR: [
              { type: "PLATFORM_SUBDOMAIN", verificationStatus: "PENDING" },
              { type: "CUSTOM", verificationStatus: "VERIFIED" },
            ],
          },
          select: { school: { select: { id: true, status: true } } },
        });
        school = domain?.school ?? null;
      }
      if (!school || school.status !== "ACTIVE") {
        throw new AuthenticationError();
      }
      schoolId = school.id;

      membership = await prisma.schoolMembership.findFirst({
        where: {
          schoolId,
          OR: [
            { normalizedSchoolUsername: normalizedIdentifier },
            { user: { normalizedEmail: normalizedIdentifier } },
          ],
          status: "ACTIVE",
        },
        select: {
          id: true,
          schoolId: true,
          userId: true,
          status: true,
          branches: {
            where: { isActive: true },
            select: { id: true, isPrimary: true },
          },
        },
      });
    }

    let user:
      | {
          id: string;
          status: "INVITED" | "PENDING_VERIFICATION" | "ACTIVE" | "LOCKED" | "SUSPENDED" | "INACTIVE" | "ARCHIVED";
        }
      | null = null;
    let credential:
      | {
          passwordHash: string;
          credentialStatus: "ACTIVE" | "LOCKED" | "RESET_REQUIRED" | "DISABLED";
          resetRequired: boolean;
          lockedUntil: Date | null;
          failedAttempts: number;
        }
      | null = null;

    if (parsed.context === "school") {
      if (!membership) {
        throw new AuthenticationError();
      }
      user = await prisma.user.findUnique({
        where: { id: membership.userId },
        select: { id: true, status: true },
      });
    } else {
      user = await prisma.user.findFirst({
        where: { normalizedEmail: normalizedIdentifier },
        select: { id: true, status: true },
      });
      if (!user) {
        throw new AuthenticationError();
      }
      const platformMembership = await prisma.platformMembership.findFirst({
        where: { userId: user.id, status: "ACTIVE" },
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
        select: { id: true },
      });
      if (!platformMembership) {
        throw new AuthenticationError();
      }
      platformMembershipId = platformMembership.id;
    }

    if (!user) {
      throw new AuthenticationError();
    }
    if (user.status !== "ACTIVE") {
      throw new AccountSecurityError();
    }

    credential = await prisma.authCredential.findUnique({
      where: { userId: user.id },
    });
    if (
      !credential ||
      credential.credentialStatus !== "ACTIVE" ||
      credential.resetRequired ||
      (credential.lockedUntil && credential.lockedUntil > new Date())
    ) {
      throw new AccountSecurityError();
    }

    stage = "verify-password";
    const verified = await verifyPassword(credential.passwordHash, parsed.password);
    if (!verified) {
      await prisma.authCredential.update({
        where: { userId: user.id },
        data: {
          failedAttempts: { increment: 1 },
          lastFailedAt: new Date(),
          lockedUntil:
            credential.failedAttempts + 1 >= 10
              ? new Date(Date.now() + 15 * 60_000)
              : null,
        },
      });
      throw new AuthenticationError();
    }

    await prisma.authCredential.update({
      where: { userId: user.id },
      data: { failedAttempts: 0, lastFailedAt: null, lockedUntil: null },
    });

    if (parsed.context === "platform") {
      stage = "resolve-platform-membership";
      const platformMembership = await prisma.platformMembership.findFirst({
        where: { id: platformMembershipId!, userId: user.id, status: "ACTIVE" },
        select: { id: true },
      });
      if (!platformMembership) {
        throw new AuthenticationError();
      }

      stage = "resolve-platform-role-security";
      const roleRequirements = await getActivePlatformRoleTwoFactorRequirement(
        prisma,
        user.id,
        platformMembership.id,
      );
      if (!roleRequirements.hasActiveRole) {
        throw new AuthenticationError();
      }

      if (roleRequirements.requiresTwoFactor) {
        const twoFactor = await prisma.twoFactorMethod.findUnique({
          where: { userId: user.id },
          select: { isEnabled: true, encryptedSecret: true },
        });
        const hasEnabledTwoFactor = Boolean(twoFactor?.isEnabled && twoFactor.encryptedSecret);
        if (!hasEnabledTwoFactor) {
          throw new AccountSecurityError();
        }

        const challengeToken = createOpaqueToken(32);
        const challenge = await prisma.authChallenge.create({
          data: {
            id: randomUUID(),
            userId: user.id,
            purpose: "TWO_FACTOR",
            tokenHash: createHash("sha256").update(challengeToken).digest("hex"),
            payload: {
              context: "platform",
              platformMembershipId: platformMembership.id,
              deviceType: parsed.deviceType,
              deviceName: parsed.deviceName,
              deviceKeyId: parsed.deviceKeyId,
            },
            expiresAt: new Date(Date.now() + 5 * 60_000),
          },
          select: { id: true },
        });
        if (!challenge.id) {
          throw new Error("Could not create authentication challenge");
        }
        throw new ChallengeRequiredError(challengeToken);
      }

      stage = "create-platform-session";
      const session = await createAuthSession(prisma, {
        userId: user.id,
        platformMembershipId: platformMembership.id,
        deviceType: parsed.deviceType,
        deviceName: parsed.deviceName,
        deviceKeyId: parsed.deviceKeyId,
        ipAddress: request.ipAddress,
        userAgent: request.userAgent,
        authenticationLevel: "PASSWORD",
        idleTimeoutMinutes: env.AUTH_SESSION_IDLE_TIMEOUT_MINUTES,
        absoluteLifetimeHours: env.AUTH_SESSION_ABSOLUTE_LIFETIME_HOURS,
        withRefreshToken: parsed.deviceType !== "WEB",
      });
      stage = "record-platform-login";
      await prisma.user.update({
        where: { id: user.id },
        data: { lastLoginAt: new Date() },
      });
      await prisma.$executeRaw`
        INSERT INTO "audit_logs" (
          "id", "school_id", "actor_id", "action", "entity_type", "entity_id", "metadata", "created_at"
        ) VALUES (
          ${randomUUID()}::uuid,
          NULL,
          ${user.id}::uuid,
          'authentication.login',
          'auth_session',
          ${session.sessionId},
          ${JSON.stringify({ deviceType: parsed.deviceType, context: parsed.context })}::jsonb,
          CURRENT_TIMESTAMP
        )
      `;
      return { session };
    }

    if (!membership) {
      throw new AuthenticationError();
    }
    const schoolTwoFactor = await prisma.twoFactorMethod.findUnique({
      where: { userId: user.id },
      select: { isEnabled: true, encryptedSecret: true },
    });
    if (schoolTwoFactor?.isEnabled && schoolTwoFactor.encryptedSecret) {
      const challengeToken = createOpaqueToken(32);
      const primaryBranch = membership.branches.find((branch) => branch.isPrimary) ?? membership.branches[0];
      await prisma.authChallenge.create({
        data: {
          id: randomUUID(),
          userId: user.id,
          schoolId: membership.schoolId,
          purpose: "TWO_FACTOR",
          tokenHash: createHash("sha256").update(challengeToken).digest("hex"),
          payload: {
            context: "school",
            membershipId: membership.id,
            branchId: primaryBranch?.id ?? null,
            deviceType: parsed.deviceType,
            deviceName: parsed.deviceName,
            deviceKeyId: parsed.deviceKeyId,
          },
          expiresAt: new Date(Date.now() + 5 * 60_000),
        },
      });
      throw new ChallengeRequiredError(challengeToken);
    }
    const primaryBranch = membership.branches.find((branch) => branch.isPrimary) ?? membership.branches[0];
    const session = await createAuthSession(prisma, {
      userId: user.id,
      schoolId: membership.schoolId,
      membershipId: membership.id,
      branchId: primaryBranch?.id,
      deviceType: parsed.deviceType,
      deviceName: parsed.deviceName,
      deviceKeyId: parsed.deviceKeyId,
      ipAddress: request.ipAddress,
      userAgent: request.userAgent,
      authenticationLevel: "PASSWORD",
      idleTimeoutMinutes: env.AUTH_SESSION_IDLE_TIMEOUT_MINUTES,
      absoluteLifetimeHours: env.AUTH_SESSION_ABSOLUTE_LIFETIME_HOURS,
      withRefreshToken: parsed.deviceType !== "WEB",
    });

    await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });
    await prisma.$executeRaw`
      INSERT INTO "audit_logs" (
        "id", "school_id", "actor_id", "action", "entity_type", "entity_id", "metadata", "created_at"
      ) VALUES (
        ${randomUUID()}::uuid,
        ${membership?.schoolId ?? schoolId}::uuid,
        ${user.id}::uuid,
        'authentication.login',
        'auth_session',
        ${session.sessionId},
        ${JSON.stringify({ deviceType: parsed.deviceType, context: parsed.context })}::jsonb,
        CURRENT_TIMESTAMP
      )
    `;
    return { session };
  } catch (error) {
    if (
      process.env.NODE_ENV === "development" &&
      !(error instanceof AuthenticationError) &&
      !(error instanceof AccountSecurityError) &&
      !(error instanceof ChallengeRequiredError)
    ) {
      const code = error && typeof error === "object" && "code" in error
        ? String((error as { code?: unknown }).code)
        : undefined;
      const stack = error instanceof Error ? error.stack?.split("\n").slice(1, 4).join("\n") : undefined;
      console.error("Unexpected authentication service failure", {
        stage,
        name: error instanceof Error ? error.name : typeof error,
        code,
        stack,
      });
    }
    throw error;
  } finally {
    if (prisma) await prisma.$disconnect();
  }
}
