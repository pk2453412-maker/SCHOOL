import "server-only";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import type { PrismaClient } from "@arclivo/database/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import { PrismaClient as GeneratedPrismaClient } from "../../../database/generated/client/client";
import { getServerEnv } from "@arclivo/config/server-env";
import { SignJWT, jwtVerify } from "jose";
import type { AuthenticatedSession } from "../types/auth-types";

const MOBILE_TOKEN_ISSUER = "arclivo-school-cloud";
const MOBILE_TOKEN_AUDIENCE = "arclivo-mobile";

export function hashSessionToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function createOpaqueToken(bytes = 32): string {
  return randomBytes(bytes).toString("base64url");
}

function getMobileJwtKey(secret: string): Uint8Array {
  return new TextEncoder().encode(
    createHash("sha256").update(secret).digest("base64url").slice(0, 32),
  );
}

async function createMobileAccessToken(input: {
  userId: string;
  schoolId?: string;
  membershipId?: string;
  branchId?: string;
  platformMembershipId?: string;
  sessionId: string;
}): Promise<string | null> {
  const env = getServerEnv();
  if (!env.AUTH_SECRET) {
    return null;
  }
  return new SignJWT({
    schoolId: input.schoolId,
    membershipId: input.membershipId,
    branchId: input.branchId,
    platformMembershipId: input.platformMembershipId,
    sessionId: input.sessionId,
    tokenType: "mobile_access",
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuer(MOBILE_TOKEN_ISSUER)
    .setAudience(MOBILE_TOKEN_AUDIENCE)
    .setSubject(input.userId)
    .setIssuedAt()
    .setExpirationTime("15m")
    .sign(getMobileJwtKey(env.AUTH_SECRET));
}

export interface VerifiedMobileAccessClaims {
  userId: string;
  sessionId: string;
  schoolId: string | null;
  membershipId: string | null;
  branchId: string | null;
  platformMembershipId: string | null;
}

export async function verifyMobileAccessToken(
  token: string,
): Promise<VerifiedMobileAccessClaims | null> {
  const env = getServerEnv();
  if (!env.AUTH_SECRET || !token || token.length > 4096) {
    return null;
  }
  try {
    const { payload } = await jwtVerify(token, getMobileJwtKey(env.AUTH_SECRET), {
      algorithms: ["HS256"],
      issuer: MOBILE_TOKEN_ISSUER,
      audience: MOBILE_TOKEN_AUDIENCE,
    });
    if (
      typeof payload.sub !== "string" ||
      typeof payload.sessionId !== "string" ||
      (payload.tokenType !== undefined && payload.tokenType !== "mobile_access")
    ) {
      return null;
    }
    return {
      userId: payload.sub,
      sessionId: payload.sessionId,
      schoolId: typeof payload.schoolId === "string" ? payload.schoolId : null,
      membershipId: typeof payload.membershipId === "string" ? payload.membershipId : null,
      branchId: typeof payload.branchId === "string" ? payload.branchId : null,
      platformMembershipId:
        typeof payload.platformMembershipId === "string" ? payload.platformMembershipId : null,
    };
  } catch {
    return null;
  }
}

export async function recordAuthAuditLog(
  prisma: GeneratedPrismaClient,
  input: {
    schoolId?: string | null;
    branchId?: string | null;
    actorId?: string | null;
    action: string;
    entityType: string;
    entityId?: string | null;
    metadata?: Record<string, unknown>;
  },
): Promise<void> {
  // arclivo_auth holds INSERT-only permission on audit_logs (no SELECT), so Prisma .create() with RETURNING * throws 42501.
  if (typeof (prisma as unknown as { $executeRaw?: unknown }).$executeRaw === "function") {
    await prisma.$executeRaw`
      INSERT INTO "audit_logs" (
        "id", "school_id", "branch_id", "actor_id", "action", "entity_type", "entity_id", "metadata", "created_at"
      ) VALUES (
        ${randomUUID()}::uuid,
        ${input.schoolId ?? null}::uuid,
        ${input.branchId ?? null}::uuid,
        ${input.actorId ?? null}::uuid,
        ${input.action},
        ${input.entityType},
        ${input.entityId ?? null},
        ${JSON.stringify(input.metadata ?? {})}::jsonb,
        CURRENT_TIMESTAMP
      )
    `;
    return;
  }

  await prisma.auditLog.create({
    data: {
      id: randomUUID(),
      schoolId: input.schoolId ?? undefined,
      branchId: input.branchId ?? undefined,
      actorId: input.actorId ?? undefined,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId ?? undefined,
      metadata: (input.metadata ?? {}) as object,
    },
  });
}

export async function recordMobileSecurityEvent(
  prisma: GeneratedPrismaClient,
  input: {
    schoolId?: string | null;
    userId?: string | null;
    sessionId?: string | null;
    deviceKeyId?: string | null;
    eventType:
      | "REFRESH_TOKEN_REUSE_DETECTED"
      | "CONCURRENT_REFRESH_BLOCKED"
      | "SESSION_REVOKED"
      | "LOGOUT_ALL_DEVICES"
      | "INVALID_DEEP_LINK"
      | "CROSS_TENANT_REJECTED"
      | "UNTRUSTED_QR_REJECTED"
      | "SYNC_CONFLICT_REJECTED";
    severity?: "INFO" | "WARNING" | "HIGH" | "CRITICAL";
    metadata?: Record<string, string | number | boolean | null>;
    ipAddress?: string;
  },
): Promise<void> {
  try {
    // arclivo_auth intentionally holds INSERT-only permission on mobile_security_events
    // without SELECT, so Prisma .create() (which emits RETURNING *) fails with 42501.
    if (typeof (prisma as unknown as { $executeRaw?: unknown }).$executeRaw === "function") {
      await prisma.$executeRaw`
        INSERT INTO "mobile_security_events" (
          "id",
          "school_id",
          "user_id",
          "session_id",
          "device_key_id",
          "event_type",
          "severity",
          "metadata",
          "ip_address"
        ) VALUES (
          ${randomUUID()}::uuid,
          ${input.schoolId ?? null}::uuid,
          ${input.userId ?? null}::uuid,
          ${input.sessionId ?? null}::uuid,
          ${input.deviceKeyId ?? null},
          ${input.eventType}::"MobileSecurityEventType",
          ${input.severity ?? "INFO"},
          ${JSON.stringify(input.metadata ?? {})}::jsonb,
          ${input.ipAddress ?? null}
        )
      `;
      return;
    }

    await prisma.mobileSecurityEvent.create({
      data: {
        id: randomUUID(),
        schoolId: input.schoolId ?? null,
        userId: input.userId ?? null,
        sessionId: input.sessionId ?? null,
        deviceKeyId: input.deviceKeyId ?? null,
        eventType: input.eventType,
        severity: input.severity ?? "INFO",
        metadata: input.metadata ?? {},
        ipAddress: input.ipAddress ?? null,
      },
    });
  } catch {
    // Allow auth runtime to succeed cleanly even before mobile migration is applied in older environments.
  }
}

export interface CreateSessionInput {
  userId: string;
  schoolId?: string;
  membershipId?: string;
  branchId?: string;
  platformMembershipId?: string;
  deviceType?: "WEB" | "ANDROID" | "IOS";
  deviceName?: string;
  deviceKeyId?: string;
  ipAddress?: string;
  userAgent?: string;
  authenticationLevel?: "PASSWORD" | "TWO_FACTOR" | "REAUTHENTICATED";
  twoFactorVerifiedAt?: Date;
  idleTimeoutMinutes?: number;
  absoluteLifetimeHours?: number;
  absoluteExpiresAt?: Date;
  withRefreshToken?: boolean;
}

export async function createAuthSession(
  prisma: PrismaClient,
  input: CreateSessionInput,
): Promise<AuthenticatedSession> {
  if (
    (!input.schoolId && !input.platformMembershipId) ||
    (input.schoolId && !input.membershipId) ||
    (input.schoolId && input.platformMembershipId) ||
    (input.platformMembershipId && (input.membershipId || input.branchId)) ||
    (input.membershipId && !input.schoolId) ||
    (input.branchId && !input.membershipId)
  ) {
    throw new Error("Authentication session context is inconsistent");
  }
  const now = new Date();
  const idleTimeoutMinutes = input.idleTimeoutMinutes ?? 30;
  const absoluteLifetimeHours = input.absoluteLifetimeHours ?? 12;
  const rawSessionToken = createOpaqueToken(32);
  const rawRefreshToken = input.withRefreshToken ? createOpaqueToken(48) : null;
  const expiresAt = new Date(now.getTime() + idleTimeoutMinutes * 60_000);
  const absoluteExpiresAt =
    input.absoluteExpiresAt && input.absoluteExpiresAt > now
      ? input.absoluteExpiresAt
      : new Date(now.getTime() + absoluteLifetimeHours * 60 * 60_000);

  let deviceId: string | undefined;
  if (input.deviceKeyId) {
    const device = await prisma.authDevice.upsert({
      where: { deviceKeyId: input.deviceKeyId },
      create: {
        id: randomUUID(),
        userId: input.userId,
        deviceType: input.deviceType ?? "WEB",
        deviceName: input.deviceName,
        deviceKeyId: input.deviceKeyId,
        lastSeenAt: now,
      },
      update: {
        userId: input.userId,
        deviceType: input.deviceType ?? "WEB",
        lastSeenAt: now,
        deviceName: input.deviceName,
      },
      select: { id: true },
    });
    deviceId = device.id;
  }

  const session = await prisma.authSession.create({
    data: {
      id: randomUUID(),
      userId: input.userId,
      schoolId: input.schoolId,
      activeMembershipId: input.membershipId,
      activeBranchId: input.branchId,
      activePlatformMembershipId: input.platformMembershipId,
      deviceId,
      tokenHash: hashSessionToken(rawSessionToken),
      refreshTokenHash: rawRefreshToken ? hashSessionToken(rawRefreshToken) : null,
      authenticationLevel: input.authenticationLevel ?? "PASSWORD",
      twoFactorVerifiedAt: input.twoFactorVerifiedAt,
      ipAddress: input.ipAddress,
      userAgent: input.userAgent,
      expiresAt,
      absoluteExpiresAt,
      lastActivityAt: now,
    },
  });

  return {
    sessionId: session.id,
    rawSessionToken,
    accessToken:
      input.deviceType && input.deviceType !== "WEB"
        ? await createMobileAccessToken({
            userId: input.userId,
            schoolId: input.schoolId,
            membershipId: input.membershipId,
            branchId: input.branchId,
            platformMembershipId: input.platformMembershipId,
            sessionId: session.id,
          })
        : null,
    rawRefreshToken,
    expiresAt,
    absoluteExpiresAt,
    userId: input.userId,
    schoolId: input.schoolId ?? null,
    membershipId: input.membershipId ?? null,
    branchId: input.branchId ?? null,
    authenticationLevel: session.authenticationLevel,
  };
}

export async function revokeAuthSession(
  prisma: PrismaClient,
  sessionId: string,
  reason: string,
): Promise<void> {
  await prisma.authSession.updateMany({
    where: { id: sessionId, revokedAt: null },
    data: { revokedAt: new Date(), revocationReason: reason.slice(0, 100) },
  });
}

export async function revokeAllUserSessions(
  prisma: PrismaClient,
  userId: string,
  reason: string,
): Promise<number> {
  const result = await prisma.authSession.updateMany({
    where: { userId, revokedAt: null },
    data: { revokedAt: new Date(), revocationReason: reason.slice(0, 100) },
  });
  return result.count;
}

function getAuthPrisma(): GeneratedPrismaClient {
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
  return new GeneratedPrismaClient({ adapter: new PrismaPg(pool) });
}

export async function revokeAuthSessionByRawToken(rawToken: string): Promise<void> {
  const prisma = getAuthPrisma();
  try {
    await prisma.authSession.updateMany({
      where: { tokenHash: hashSessionToken(rawToken), revokedAt: null },
      data: { revokedAt: new Date(), revocationReason: "logout" },
    });
  } finally {
    await prisma.$disconnect();
  }
}

export async function revokeAuthSessionById(
  sessionId: string,
  reason = "logout",
): Promise<{ revoked: boolean; userId: string | null; schoolId: string | null; deviceKeyId: string | null }> {
  const prisma = getAuthPrisma();
  try {
    const existing = await prisma.authSession.findUnique({
      where: { id: sessionId },
      include: { device: { select: { deviceKeyId: true } } },
    });
    if (!existing) {
      return { revoked: false, userId: null, schoolId: null, deviceKeyId: null };
    }
    const result = await prisma.authSession.updateMany({
      where: { id: sessionId, revokedAt: null },
      data: { revokedAt: new Date(), revocationReason: reason.slice(0, 100) },
    });
    if (result.count > 0) {
      await recordMobileSecurityEvent(prisma, {
        schoolId: existing.schoolId,
        userId: existing.userId,
        sessionId: existing.id,
        deviceKeyId: existing.device?.deviceKeyId ?? null,
        eventType: "SESSION_REVOKED",
        severity: "INFO",
        metadata: { reason: reason.slice(0, 100) },
      });
    }
    return {
      revoked: result.count > 0,
      userId: existing.userId,
      schoolId: existing.schoolId,
      deviceKeyId: existing.device?.deviceKeyId ?? null,
    };
  } finally {
    await prisma.$disconnect();
  }
}

export async function revokeAllSessionsForUser(
  userId: string,
  reason = "logout_all_devices",
): Promise<number> {
  const prisma = getAuthPrisma();
  try {
    const count = await revokeAllUserSessions(prisma as unknown as PrismaClient, userId, reason);
    await recordMobileSecurityEvent(prisma, {
      userId,
      eventType: "LOGOUT_ALL_DEVICES",
      severity: "INFO",
      metadata: { revokedCount: count, reason: reason.slice(0, 100) },
    });
    return count;
  } finally {
    await prisma.$disconnect();
  }
}

export async function refreshAuthSession(
  rawRefreshToken: string,
  options?: { ipAddress?: string; userAgent?: string; deviceKeyId?: string },
): Promise<AuthenticatedSession | null> {
  const prisma = getAuthPrisma();
  try {
    const now = new Date();
    const previous = await prisma.authSession.findUnique({
      where: { refreshTokenHash: hashSessionToken(rawRefreshToken) },
      include: {
        user: { select: { status: true } },
        school: { select: { status: true } },
        membership: { select: { id: true, status: true } },
        device: { select: { id: true, deviceType: true, deviceName: true, deviceKeyId: true } },
      },
    });
    if (!previous) {
      return null;
    }

    // Refresh token reuse detection: if a previously rotated refresh token is replayed, revoke active device/mobile chain.
    if (previous.revokedAt) {
      if (previous.revocationReason === "refresh_rotation") {
        const revokedChain = await prisma.authSession.updateMany({
          where: {
            userId: previous.userId,
            revokedAt: null,
            ...(previous.deviceId
              ? { deviceId: previous.deviceId }
              : { refreshTokenHash: { not: null } }),
          },
          data: {
            revokedAt: now,
            revocationReason: "refresh_token_reuse_detected",
          },
        });
        await recordMobileSecurityEvent(prisma, {
          schoolId: previous.schoolId,
          userId: previous.userId,
          sessionId: previous.id,
          deviceKeyId: previous.device?.deviceKeyId ?? options?.deviceKeyId ?? null,
          eventType: "REFRESH_TOKEN_REUSE_DETECTED",
          severity: "CRITICAL",
          ipAddress: options?.ipAddress,
          metadata: {
            revokedSessionCount: revokedChain.count,
            previousSessionId: previous.id,
          },
        });
        if (previous.schoolId) {
          await recordAuthAuditLog(prisma, {
            schoolId: previous.schoolId,
            actorId: previous.userId,
            action: "authentication.refresh_reuse_detected",
            entityType: "auth_session",
            entityId: previous.id,
            metadata: { revokedSessionCount: revokedChain.count },
          });
        }
      }
      return null;
    }

    if (
      previous.expiresAt <= now ||
      previous.absoluteExpiresAt <= now ||
      previous.user.status !== "ACTIVE"
    ) {
      return null;
    }

    if (
      previous.schoolId &&
      (!previous.school ||
        !["ACTIVE", "TRIAL"].includes(previous.school.status) ||
        !previous.membership ||
        previous.membership.status !== "ACTIVE")
    ) {
      return null;
    }

    if (
      options?.deviceKeyId &&
      previous.device?.deviceKeyId &&
      options.deviceKeyId !== previous.device.deviceKeyId
    ) {
      await prisma.authSession.updateMany({
        where: { id: previous.id, revokedAt: null },
        data: { revokedAt: now, revocationReason: "device_mismatch" },
      });
      await recordMobileSecurityEvent(prisma, {
        schoolId: previous.schoolId,
        userId: previous.userId,
        sessionId: previous.id,
        deviceKeyId: options.deviceKeyId,
        eventType: "SESSION_REVOKED",
        severity: "HIGH",
        ipAddress: options.ipAddress,
        metadata: { reason: "device_key_mismatch" },
      });
      return null;
    }

    // Atomic compare-and-revoke to block concurrent refresh races cleanly.
    const claimed = await prisma.authSession.updateMany({
      where: { id: previous.id, revokedAt: null },
      data: { revokedAt: now, revocationReason: "refresh_rotation" },
    });
    if (claimed.count !== 1) {
      await recordMobileSecurityEvent(prisma, {
        schoolId: previous.schoolId,
        userId: previous.userId,
        sessionId: previous.id,
        deviceKeyId: previous.device?.deviceKeyId ?? options?.deviceKeyId ?? null,
        eventType: "CONCURRENT_REFRESH_BLOCKED",
        severity: "WARNING",
        ipAddress: options?.ipAddress,
      });
      return null;
    }

    const env = getServerEnv();
    return createAuthSession(prisma as unknown as PrismaClient, {
      userId: previous.userId,
      schoolId: previous.schoolId ?? undefined,
      membershipId: previous.activeMembershipId ?? undefined,
      branchId: previous.activeBranchId ?? undefined,
      platformMembershipId: previous.activePlatformMembershipId ?? undefined,
      authenticationLevel: previous.authenticationLevel,
      twoFactorVerifiedAt: previous.twoFactorVerifiedAt ?? undefined,
      idleTimeoutMinutes: env.AUTH_SESSION_IDLE_TIMEOUT_MINUTES,
      absoluteLifetimeHours: env.AUTH_SESSION_ABSOLUTE_LIFETIME_HOURS,
      absoluteExpiresAt: previous.absoluteExpiresAt,
      deviceType: previous.device?.deviceType,
      deviceName: previous.device?.deviceName ?? undefined,
      deviceKeyId: previous.device?.deviceKeyId,
      ipAddress: options?.ipAddress ?? previous.ipAddress ?? undefined,
      userAgent: options?.userAgent ?? previous.userAgent ?? undefined,
      withRefreshToken: true,
    });
  } finally {
    await prisma.$disconnect();
  }
}
