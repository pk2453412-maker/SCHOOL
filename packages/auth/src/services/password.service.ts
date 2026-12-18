import "server-only";
import { hash, verify } from "@node-rs/argon2";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import { PrismaClient } from "../../../database/generated/client/client";
import { getServerEnv } from "@arclivo/config/server-env";

export const argon2Options = {
  memoryCost: 19456,
  timeCost: 2,
  parallelism: 1,
  hashLength: 32,
} as const;

export async function hashPassword(password: string): Promise<string> {
  if (password.length < 12 || password.length > 1024) {
    throw new RangeError("Password must contain between 12 and 1024 characters");
  }
  return hash(password, argon2Options);
}

export async function verifyPassword(passwordHash: string, password: string): Promise<boolean> {
  if (!passwordHash || password.length > 1024) {
    return false;
  }
  try {
    return await verify(passwordHash, password);
  } catch {
    return false;
  }
}

export function validatePasswordStrength(password: string): void {
  if (password.length < 12) {
    throw new RangeError("Use at least 12 characters");
  }
  if (password.length > 1024) {
    throw new RangeError("Password is too long");
  }
  if (/\s{3,}/.test(password)) {
    throw new RangeError("Avoid excessive whitespace");
  }
  if (/^(?:password|qwerty|123456|letmein)/i.test(password)) {
    throw new RangeError("Choose a less commonly used passphrase");
  }
}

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

export async function changePasswordWithReauthentication(input: {
  userId: string;
  currentPassword: string;
  newPassword: string;
  reauthenticatedWithFreshSession: boolean;
}): Promise<void> {
  if (!input.reauthenticatedWithFreshSession) {
    throw new Error("Reauthentication is required");
  }
  validatePasswordStrength(input.newPassword);
  const prisma = getAuthPrisma();
  try {
    const credential = await prisma.authCredential.findUnique({
      where: { userId: input.userId },
    });
    if (!credential || !(await verifyPassword(credential.passwordHash, input.currentPassword))) {
      throw new Error("Invalid authentication details");
    }
    await prisma.authCredential.update({
      where: { userId: input.userId },
      data: {
        passwordHash: await hashPassword(input.newPassword),
        passwordAlgorithm: "argon2id",
        resetRequired: false,
        failedAttempts: 0,
        lockedUntil: null,
        lastFailedAt: null,
        passwordChangedAt: new Date(),
      },
    });
    await prisma.user.update({
      where: { id: input.userId },
      data: { passwordChangedAt: new Date() },
    });
    await prisma.authSession.updateMany({
      where: { userId: input.userId, revokedAt: null },
      data: { revokedAt: new Date(), revocationReason: "password_change" },
    });
  } finally {
    await prisma.$disconnect();
  }
}
