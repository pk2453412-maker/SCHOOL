import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import { PrismaClient } from "../../../database/generated/client/client";
import { getServerEnv } from "@arclivo/config/server-env";
import { z } from "zod";
import { hashPassword, validatePasswordStrength } from "./password.service";
import { createVerification, consumeVerification } from "./verification.service";

const recoveryRequestSchema = z.object({
  email: z.email().max(254),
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
      select: { id: true },
    });
    if (user) {
      await createVerification(user.id, normalizedEmail, "PASSWORD_RESET");
    }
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
