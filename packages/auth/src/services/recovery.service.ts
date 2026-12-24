import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import { PrismaClient } from "../../../database/generated/client/client";
import { getServerEnv } from "@arclivo/config/server-env";
import { z } from "zod";
import { hashPassword, validatePasswordStrength } from "./password.service";
import { getActivePlatformRoleTwoFactorRequirement } from "./platform-role-security";
import { createVerification, consumeVerification } from "./verification.service";

const recoveryRequestSchema = z.object({
  email: z.email().max(254),
  context: z.literal("platform").optional(),
}).strict();

const recoveryConfirmSchema = z.object({
  token: z.string().trim().min(32).max(256),
  newPassword: z.string().min(12).max(1024),
}).strict();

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

export async function requestPasswordRecovery(input: unknown): Promise<void> {
  const parsed = recoveryRequestSchema.parse(input);
  const normalizedEmail = parsed.email.trim().toLowerCase();
  const prisma = getAuthPrisma();
  try {
    const user = await prisma.user.findUnique({
      where: { normalizedEmail },
      select: { id: true, status: true, emailVerifiedAt: true },
    });
    if (!user) return;
    if (parsed.context !== "platform") {
      await createVerification(user.id, normalizedEmail, "PASSWORD_RESET");
      return;
    }
    const env = getServerEnv();
    if (user.status !== "ACTIVE" || !user.emailVerifiedAt || !env.RESEND_API_KEY || !env.RESEND_FROM_EMAIL) return;
    const memberships = await prisma.platformMembership.findMany({
      where: { userId: user.id, status: "ACTIVE" },
      select: { id: true },
    });
    const roles = await Promise.all(memberships.map(({ id }) => getActivePlatformRoleTwoFactorRequirement(prisma, user.id, id)));
    if (!roles.some(({ hasActiveRole }) => hasActiveRole)) return;
    const code = await createVerification(user.id, normalizedEmail, "PASSWORD_RESET");
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      signal: AbortSignal.timeout(10_000),
      headers: { Authorization: "Bearer " + env.RESEND_API_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: env.RESEND_FROM_EMAIL, to: [normalizedEmail], subject: "Arclivo platform password recovery",
        text: "Enter this recovery code on the Arclivo sign-in recovery form: " + code
          + "\n\nThe code expires in 30 minutes. If you did not request this email, you can ignore it.",
      }),
    });
    if (!response.ok) throw new Error("Platform password recovery delivery failed.");
  } finally {
    await prisma.$disconnect();
  }
}

export async function confirmPasswordRecovery(input: unknown): Promise<void> {
  const parsed = recoveryConfirmSchema.parse(input);
  validatePasswordStrength(parsed.newPassword);
  const recovery = await consumeVerification(parsed.token, "PASSWORD_RESET");
  const prisma = getAuthPrisma();
  try {
    await prisma.authCredential.update({
      where: { userId: recovery.userId },
      data: {
        passwordHash: await hashPassword(parsed.newPassword),
        passwordAlgorithm: "argon2id",
        resetRequired: false,
        failedAttempts: 0,
        lockedUntil: null,
        lastFailedAt: null,
        passwordChangedAt: new Date(),
      },
    });
    await prisma.user.update({
      where: { id: recovery.userId },
      data: { passwordChangedAt: new Date() },
    });
    await prisma.authSession.updateMany({
      where: { userId: recovery.userId, revokedAt: null },
      data: { revokedAt: new Date(), revocationReason: "password_reset" },
    });
  } finally {
    await prisma.$disconnect();
  }
}
