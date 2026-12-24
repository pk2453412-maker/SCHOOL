import "server-only";
import { createHash, createHmac, randomBytes, randomInt, randomUUID, timingSafeEqual } from "node:crypto";
import { EncryptJWT, jwtDecrypt } from "jose";
import { TOTP } from "otpauth";
import { z } from "zod";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import { PrismaClient } from "../../../database/generated/client/client";
import { getServerEnv } from "@arclivo/config/server-env";
import { AuthenticationError } from "../errors/auth-errors";
import { challengeVerificationSchema } from "../validations/auth.validations";
import { createAuthSession } from "./session.service";
import { verifyPassword } from "./password.service";
import { getActivePlatformRoleTwoFactorRequirement } from "./platform-role-security";
import type { AuthenticatedSession } from "../types/auth-types";

const challengePayloadSchema = z.object({
  context: z.enum(["school", "platform"]),
  membershipId: z.uuid().optional(),
  branchId: z.uuid().nullable().optional(),
  platformMembershipId: z.uuid().optional(),
  deviceType: z.enum(["WEB", "ANDROID", "IOS"]).optional(),
  deviceName: z.string().max(100).optional(),
  deviceKeyId: z.string().max(128).optional(),
  emailOtpHash: z.string().regex(/^[a-f0-9]{64}$/).optional(),
}).strict();

function getAuthPrisma(): PrismaClient {
  const env = getServerEnv();
  if (!env.AUTH_RESOLVER_DATABASE_URL) {
    throw new Error("AUTH_RESOLVER_DATABASE_URL is not configured");
  }
  const pool = new Pool({
    connectionString: env.AUTH_RESOLVER_DATABASE_URL,
    max: 5,
    connectionTimeoutMillis: 1500,
    options: "-c timezone=UTC",
  });
  return new PrismaClient({ adapter: new PrismaPg(pool) });
}

function encryptionKey(secret: string): Uint8Array {
  if (secret.trim().length < 32) {
    throw new Error("AUTH_SECRET must contain at least 32 characters");
  }
  return new TextEncoder().encode(
    createHash("sha256").update(secret).digest("base64url").slice(0, 32),
  );
}

export async function encryptTotpSecret(secret: string): Promise<string> {
  const env = getServerEnv();
  if (!env.AUTH_SECRET) {
    throw new Error("AUTH_SECRET is not configured");
  }
  return new EncryptJWT({ secret })
    .setProtectedHeader({ alg: "dir", enc: "A256GCM" })
    .setIssuedAt()
    .encrypt(encryptionKey(env.AUTH_SECRET));
}

export async function decryptTotpSecret(encryptedSecret: string): Promise<string> {
  const env = getServerEnv();
  if (!env.AUTH_SECRET) {
    throw new Error("AUTH_SECRET is not configured");
  }
  const { payload } = await jwtDecrypt(
    encryptedSecret,
    encryptionKey(env.AUTH_SECRET),
  );
  if (typeof payload.secret !== "string") {
    throw new Error("TOTP secret is unavailable");
  }
  return payload.secret;
}

export async function createTotpEnrollment(userId: string): Promise<{
  otpauthUri: string;
  recoveryCodes: string[];
}> {
  const env = getServerEnv();
  const prisma = getAuthPrisma();
  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { displayName: true },
    });
    if (!user) {
      throw new AuthenticationError();
    }
    const secret = new TOTP({
      issuer: env.APP_NAME,
      label: user.displayName,
      algorithm: "SHA1",
      digits: 6,
      period: 30,
    }).secret.base32;
    const totp = new TOTP({
      issuer: env.APP_NAME,
      label: user.displayName,
      secret,
      algorithm: "SHA1",
      digits: 6,
      period: 30,
    });
    const recoveryCodes = Array.from({ length: 10 }, () =>
      randomBytes(5).toString("base64url").toUpperCase(),
    );
    await prisma.twoFactorMethod.upsert({
      where: { userId },
      create: {
        id: randomUUID(),
        userId,
        encryptedSecret: await encryptTotpSecret(secret),
        backupCodesHash: recoveryCodes.map((code) =>
          createHash("sha256").update(code).digest("hex"),
        ),
        isEnabled: false,
      },
      update: {
        encryptedSecret: await encryptTotpSecret(secret),
        backupCodesHash: recoveryCodes.map((code) =>
          createHash("sha256").update(code).digest("hex"),
        ),
        isEnabled: false,
      },
    });
    return { otpauthUri: totp.toString(), recoveryCodes };
  } finally {
    await prisma.$disconnect();
  }
}

async function verifyTotpCode(encryptedSecret: string, code: string): Promise<boolean> {
  if (!/^[0-9]{6}$/.test(code)) return false;
  const secret = await decryptTotpSecret(encryptedSecret);
  const totp = new TOTP({ issuer: getServerEnv().APP_NAME, algorithm: "SHA1", digits: 6, period: 30, secret });
  return totp.validate({ token: code, window: 1 }) !== null;
}

async function verifyCurrentPassword(userId: string, password: string): Promise<void> {
  const prisma = getAuthPrisma();
  try {
    const [user, credential] = await Promise.all([
      prisma.user.findUnique({ where: { id: userId }, select: { status: true } }),
      prisma.authCredential.findUnique({ where: { userId }, select: { passwordHash: true, credentialStatus: true, resetRequired: true, lockedUntil: true } }),
    ]);
    if (
      user?.status !== "ACTIVE" || !credential || credential.credentialStatus !== "ACTIVE" ||
      credential.resetRequired || (credential.lockedUntil && credential.lockedUntil > new Date()) ||
      !(await verifyPassword(credential.passwordHash, password))
    ) {
      throw new AuthenticationError();
    }
  } finally {
    await prisma.$disconnect();
  }
}

export async function beginTotpEnrollment(userId: string, currentPassword: string) {
  await verifyCurrentPassword(userId, currentPassword);
  const status = await getTwoFactorStatus(userId);
  if (status.enabled) throw new AuthenticationError();
  return createTotpEnrollment(userId);
}

export async function getTwoFactorStatus(userId: string): Promise<{ enabled: boolean }> {
  const prisma = getAuthPrisma();
  try {
    const method = await prisma.twoFactorMethod.findUnique({ where: { userId }, select: { isEnabled: true } });
    return { enabled: method?.isEnabled ?? false };
  } finally {
    await prisma.$disconnect();
  }
}

function localEmailOtpHash(challengeId: string, code: string, secret: string): Buffer {
  return createHmac("sha256", secret).update(`${challengeId}:${code}`).digest();
}

export async function sendLocalEmailSecondFactor(challengeToken: string): Promise<boolean> {
  const env = getServerEnv();
  if (
    env.NODE_ENV !== "development" || env.AUTH_EMAIL_OTP_ENABLED !== "true" ||
    !env.RESEND_API_KEY || !env.RESEND_FROM_EMAIL || !env.AUTH_SECRET
  ) {
    return false;
  }

  const prisma = getAuthPrisma();
  try {
    const challenge = await prisma.authChallenge.findUnique({
      where: { tokenHash: createHash("sha256").update(challengeToken).digest("hex") },
    });
    if (
      !challenge || challenge.status !== "PENDING" || challenge.purpose !== "TWO_FACTOR" ||
      challenge.expiresAt <= new Date()
    ) {
      return false;
    }
    const payload = challengePayloadSchema.safeParse(challenge.payload);
    if (!payload.success || payload.data.context !== "platform") return false;
    const user = await prisma.user.findUnique({
      where: { id: challenge.userId },
      select: { email: true, status: true },
    });
    if (!user?.email || user.status !== "ACTIVE") return false;

    const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
    const codeHash = localEmailOtpHash(challenge.id, code, env.AUTH_SECRET);
    const originalPayload = payload.data;
    await prisma.authChallenge.update({
      where: { id: challenge.id },
      data: { payload: { ...originalPayload, emailOtpHash: codeHash.toString("hex") } },
    });

    let response: Response;
    const emailRecipient =
      env.NODE_ENV === "development"
        ? env.AUTH_EMAIL_OTP_DEV_RECIPIENT ?? user.email
        : user.email;
    try {
      response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${env.RESEND_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: env.RESEND_FROM_EMAIL,
          to: [emailRecipient],
          subject: "Your Arclivo local sign-in code",
          text: `Your local Arclivo sign-in code is ${code}. It expires in five minutes. If you did not request this code, you can ignore this email.`,
        }),
        signal: AbortSignal.timeout(10_000),
      });
    } catch {
      await prisma.authChallenge.update({
        where: { id: challenge.id },
        data: { payload: originalPayload },
      });
      return false;
    }

    if (!response.ok) {
      await prisma.authChallenge.update({
        where: { id: challenge.id },
        data: { payload: originalPayload },
      });
      return false;
    }
    return true;
  } finally {
    await prisma.$disconnect();
  }
}

export async function confirmTotpEnrollment(userId: string, code: string) {
  const prisma = getAuthPrisma();
  try {
    const method = await prisma.twoFactorMethod.findUnique({ where: { userId } });
    if (!method || method.isEnabled || !(await verifyTotpCode(method.encryptedSecret, code))) {
      throw new AuthenticationError();
    }
    await prisma.twoFactorMethod.update({ where: { userId }, data: { isEnabled: true, lastVerifiedAt: new Date() } });
    return { enabled: true };
  } finally {
    await prisma.$disconnect();
  }
}

export async function rotateTotpRecoveryCodes(userId: string, currentPassword: string, code: string) {
  await verifyCurrentPassword(userId, currentPassword);
  const prisma = getAuthPrisma();
  try {
    const method = await prisma.twoFactorMethod.findUnique({ where: { userId } });
    if (!method?.isEnabled || !(await verifyTotpCode(method.encryptedSecret, code))) {
      throw new AuthenticationError();
    }
    const recoveryCodes = Array.from({ length: 10 }, () => randomBytes(5).toString("base64url").toUpperCase());
    await prisma.twoFactorMethod.update({
      where: { userId },
      data: { backupCodesHash: recoveryCodes.map((value) => createHash("sha256").update(value).digest("hex")) },
    });
    return { recoveryCodes };
  } finally {
    await prisma.$disconnect();
  }
}

export async function disableTotp(userId: string, currentPassword: string, code: string) {
  await verifyCurrentPassword(userId, currentPassword);
  const prisma = getAuthPrisma();
  try {
    const memberships = await prisma.platformMembership.findMany({ where: { userId, status: "ACTIVE" }, select: { id: true } });
    const roleSecurity = await Promise.all(memberships.map(({ id }) => getActivePlatformRoleTwoFactorRequirement(prisma, userId, id)));
    if (roleSecurity.some(({ requiresTwoFactor }) => requiresTwoFactor)) throw new AuthenticationError();
    const method = await prisma.twoFactorMethod.findUnique({ where: { userId } });
    if (!method?.isEnabled || !(await verifyTotpCode(method.encryptedSecret, code))) {
      throw new AuthenticationError();
    }
    await prisma.twoFactorMethod.update({ where: { userId }, data: { isEnabled: false, backupCodesHash: [] } });
    return { enabled: false };
  } finally {
    await prisma.$disconnect();
  }
}

export async function verifyTotpChallenge(input: unknown): Promise<AuthenticatedSession> {
  const parsed = challengeVerificationSchema.parse(input);
  const env = getServerEnv();
  const prisma = getAuthPrisma();
  try {
    const challengeTokenHash = createHash("sha256").update(parsed.challengeToken).digest("hex");
    const challenge = await prisma.authChallenge.findUnique({
      where: { tokenHash: challengeTokenHash },
    });
    if (
      !challenge ||
      challenge.status !== "PENDING" ||
      challenge.purpose !== "TWO_FACTOR" ||
      challenge.expiresAt <= new Date()
    ) {
      throw new AuthenticationError();
    }
    if (challenge.attempts >= 5) {
      await prisma.authChallenge.update({
        where: { id: challenge.id },
        data: { status: "CANCELLED" },
      });
      throw new AuthenticationError();
    }

    const method = await prisma.twoFactorMethod.findUnique({
      where: { userId: challenge.userId },
    });
    if (!method?.isEnabled || !method.encryptedSecret) {
      throw new AuthenticationError();
    }

    const payloadResult = challengePayloadSchema.safeParse(challenge.payload);
    if (!payloadResult.success) throw new AuthenticationError();
    const payload = payloadResult.data;
    if (payload.context === "platform") {
      if (!payload.platformMembershipId || (payload.deviceType && payload.deviceType !== "WEB")) throw new AuthenticationError();
      const roleSecurity = await getActivePlatformRoleTwoFactorRequirement(
        prisma,
        challenge.userId,
        payload.platformMembershipId,
      );
      if (!roleSecurity.hasActiveRole || !roleSecurity.requiresTwoFactor) {
        throw new AuthenticationError();
      }
    }
    let verified = false;
    if (/^[0-9]{6}$/.test(parsed.code)) {
      const secret = await decryptTotpSecret(method.encryptedSecret);
      const totp = new TOTP({
        issuer: env.APP_NAME,
        algorithm: "SHA1",
        digits: 6,
        period: 30,
        secret,
      });
      verified = totp.validate({ token: parsed.code, window: 1 }) !== null;
      if (
        !verified && env.NODE_ENV === "development" && env.AUTH_EMAIL_OTP_ENABLED === "true" &&
        payload.context === "platform" && payload.emailOtpHash && env.AUTH_SECRET
      ) {
        const expected = Buffer.from(payload.emailOtpHash, "hex");
        const candidate = localEmailOtpHash(challenge.id, parsed.code, env.AUTH_SECRET);
        verified = expected.length === candidate.length && timingSafeEqual(expected, candidate);
      }
    } else {
      const codeHash = createHash("sha256").update(parsed.code).digest("hex");
      const remainingCodes = (method.backupCodesHash as unknown as string[]).filter(
        (storedHash) => storedHash !== codeHash,
      );
      verified = remainingCodes.length !== (method.backupCodesHash as unknown as string[]).length;
      if (verified) {
        await prisma.twoFactorMethod.update({
          where: { userId: challenge.userId },
          data: { backupCodesHash: remainingCodes },
        });
      }
    }

    if (!verified) {
      await prisma.authChallenge.update({
        where: { id: challenge.id },
        data: { attempts: { increment: 1 } },
      });
      throw new AuthenticationError();
    }

    await prisma.authChallenge.update({
      where: { id: challenge.id },
      data: { status: "VERIFIED", verifiedAt: new Date() },
    });
    const now = new Date();
    if (payload.context === "school") {
      if (!challenge.schoolId || !payload.membershipId || payload.platformMembershipId) {
        throw new AuthenticationError();
      }
      const membership = await prisma.schoolMembership.findFirst({
        where: {
          id: payload.membershipId,
          schoolId: challenge.schoolId,
          userId: challenge.userId,
          status: "ACTIVE",
          school: { status: { in: ["ACTIVE", "TRIAL"] } },
          user: { status: "ACTIVE" },
        },
        select: { id: true },
      });
      if (!membership) throw new AuthenticationError();
      if (payload.branchId) {
        const branchMembership = await prisma.branchMembership.findFirst({
          where: {
            id: payload.branchId,
            membershipId: membership.id,
            schoolId: challenge.schoolId,
            isActive: true,
          },
          select: { id: true },
        });
        if (!branchMembership) throw new AuthenticationError();
      }
    } else {
      if (challenge.schoolId || !payload.platformMembershipId || payload.membershipId || payload.branchId) {
        throw new AuthenticationError();
      }
      const membership = await prisma.platformMembership.findFirst({
        where: {
          id: payload.platformMembershipId,
          userId: challenge.userId,
          status: "ACTIVE",
          user: { status: "ACTIVE" },
        },
        select: { id: true },
      });
      if (!membership) throw new AuthenticationError();
    }
    const session = await createAuthSession(prisma, {
      userId: challenge.userId,
      schoolId: challenge.schoolId ?? undefined,
      membershipId: payload.context === "school" ? payload.membershipId : undefined,
      branchId: payload.context === "school" ? payload.branchId ?? undefined : undefined,
      platformMembershipId:
        payload.context === "platform" ? payload.platformMembershipId : undefined,
      deviceType: payload.deviceType,
      deviceName: payload.deviceName,
      deviceKeyId: payload.deviceKeyId,
      authenticationLevel: "TWO_FACTOR",
      twoFactorVerifiedAt: now,
      idleTimeoutMinutes: env.AUTH_SESSION_IDLE_TIMEOUT_MINUTES,
      absoluteLifetimeHours: env.AUTH_SESSION_ABSOLUTE_LIFETIME_HOURS,
      withRefreshToken: true,
    });
    await prisma.user.update({
      where: { id: challenge.userId },
      data: { lastLoginAt: now },
    });
    return session;
  } finally {
    await prisma.$disconnect();
  }
}
