import "server-only";
import { randomUUID } from "node:crypto";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { config as loadEnv } from "dotenv";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@arclivo/database/client";
import { Pool } from "pg";
import { TOTP } from "otpauth";
import { encryptTotpSecret } from "../src/services/two-factor.service";
import { hashPassword } from "../src/services/password.service";

loadEnv({ path: resolve(dirname(fileURLToPath(import.meta.url)), "../../../.env") });

if (process.env.NODE_ENV !== "development" || process.env.ALLOW_DEVELOPMENT_SEED !== "true") {
  throw new Error(
    "Local platform admin creation requires NODE_ENV=development and ALLOW_DEVELOPMENT_SEED=true",
  );
}

const appDatabaseUrl = process.env.DATABASE_URL;
const databaseAdmin = process.env.POSTGRES_USER;
const databaseAdminPassword = process.env.POSTGRES_PASSWORD;
const email = process.env.LOCAL_PLATFORM_ADMIN_EMAIL?.trim().toLowerCase();
const previousEmail = process.env.LOCAL_PLATFORM_ADMIN_PREVIOUS_EMAIL?.trim().toLowerCase();
const password = process.env.LOCAL_PLATFORM_ADMIN_PASSWORD;
const totpSecret = process.env.LOCAL_PLATFORM_ADMIN_TOTP_SECRET?.trim().toUpperCase();
if (
  !appDatabaseUrl ||
  !databaseAdmin ||
  !databaseAdminPassword ||
  !email ||
  !password ||
  !totpSecret
) {
  throw new Error(
    "Set local DATABASE_URL, POSTGRES_USER, POSTGRES_PASSWORD, and LOCAL_PLATFORM_ADMIN_EMAIL, LOCAL_PLATFORM_ADMIN_PASSWORD, and LOCAL_PLATFORM_ADMIN_TOTP_SECRET in .env.",
  );
}

const connectionUrl = new URL(appDatabaseUrl);
connectionUrl.username = databaseAdmin;
connectionUrl.password = databaseAdminPassword;
if (
  !["localhost", "127.0.0.1", "::1"].includes(connectionUrl.hostname) ||
  !email.includes("@") || /\s/.test(email) ||
  password.length < 12 ||
  !/^[A-Z2-7]{26,64}$/.test(totpSecret)
) {
  throw new Error(
    "The local admin bootstrap accepts only localhost database URLs, a valid email address, long passwords, and Base32 TOTP secrets.",
  );
}

const connectionString = connectionUrl.toString();
const pool = new Pool({ connectionString, max: 1, connectionTimeoutMillis: 1500 });
const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });
const now = new Date();

try {
  const adminCheck = await prisma.$queryRaw<Array<{ is_superuser: boolean }>>`
    SELECT rolsuper AS is_superuser FROM pg_roles WHERE rolname = current_user
  `;
  if (!adminCheck[0]?.is_superuser) {
    throw new Error(
      "Local platform admin bootstrap requires the local PostgreSQL administrator account.",
    );
  }

  const [targetUser, oldUser, role] = await Promise.all([
    prisma.user.findUnique({
      where: { normalizedEmail: email },
      select: {
        id: true,
        normalizedEmail: true,
        platformMemberships: {
          where: { type: "PLATFORM_ADMIN" },
          select: { id: true },
          take: 1,
        },
      },
    }),
    previousEmail && previousEmail !== email
      ? prisma.user.findUnique({
          where: { normalizedEmail: previousEmail },
          select: {
            id: true,
            normalizedEmail: true,
            platformMemberships: {
              where: { type: "PLATFORM_ADMIN" },
              select: { id: true },
              take: 1,
            },
          },
        })
      : Promise.resolve(null),
    prisma.role.findFirst({
      where: {
        key: "PLATFORM_ADMIN",
        context: "PLATFORM",
        schoolId: null,
        isSystem: true,
        isActive: true,
      },
      select: { id: true },
    }),
  ]);
  if (targetUser && oldUser && targetUser.id !== oldUser.id) {
    throw new Error("Both the target and previous local admin emails are already in use.");
  }
  const existingUser = targetUser ?? oldUser;

  if (existingUser && existingUser.platformMemberships.length === 0) {
    throw new Error(
      "That local email already belongs to a non-platform account. Choose a different LOCAL_PLATFORM_ADMIN_EMAIL.",
    );
  }
  if (!role) {
    throw new Error(
      "Platform role templates are missing. Apply migrations, then run pnpm --filter @arclivo/permissions seed.",
    );
  }

  const passwordHash = await hashPassword(password);
  const encryptedSecret = await encryptTotpSecret(totpSecret);
  const appName = process.env.APP_NAME ?? "Arclivo School Cloud";
  const totpUri = new TOTP({
    issuer: appName,
    label: email,
    algorithm: "SHA1",
    digits: 6,
    period: 30,
    secret: totpSecret,
  }).toString();

  await prisma.$transaction(async (transaction) => {
    if (existingUser && existingUser.normalizedEmail !== email) {
      await transaction.user.update({
        where: { id: existingUser.id },
        data: { email, normalizedEmail: email },
      });
    }
    const user = await transaction.user.upsert({
      where: { normalizedEmail: email },
      create: {
        id: randomUUID(),
        firstName: "Local",
        lastName: "Administrator",
        displayName: "Local Platform Administrator",
        email,
        normalizedEmail: email,
        emailVerifiedAt: now,
        status: "ACTIVE",
        passwordChangedAt: now,
      },
      update: {
        firstName: "Local",
        lastName: "Administrator",
        displayName: "Local Platform Administrator",
        email,
        emailVerifiedAt: now,
        status: "ACTIVE",
        passwordChangedAt: now,
        archivedAt: null,
      },
      select: { id: true },
    });

    const membership = await transaction.platformMembership.upsert({
      where: { userId_type: { userId: user.id, type: "PLATFORM_ADMIN" } },
      create: {
        id: randomUUID(),
        userId: user.id,
        type: "PLATFORM_ADMIN",
        status: "ACTIVE",
      },
      update: { status: "ACTIVE" },
      select: { id: true },
    });

    await transaction.authCredential.upsert({
      where: { userId: user.id },
      create: {
        id: randomUUID(),
        userId: user.id,
        passwordHash,
        passwordAlgorithm: "argon2id",
        credentialStatus: "ACTIVE",
        resetRequired: false,
        passwordChangedAt: now,
      },
      update: {
        passwordHash,
        passwordAlgorithm: "argon2id",
        credentialStatus: "ACTIVE",
        resetRequired: false,
        failedAttempts: 0,
        lockedUntil: null,
        lastFailedAt: null,
        passwordChangedAt: now,
      },
    });

    await transaction.twoFactorMethod.upsert({
      where: { userId: user.id },
      create: {
        id: randomUUID(),
        userId: user.id,
        encryptedSecret,
        isEnabled: true,
        lastVerifiedAt: now,
      },
      update: { encryptedSecret, isEnabled: true, lastVerifiedAt: now },
    });

    const assignment = await transaction.platformRoleAssignment.findFirst({
      where: { membershipId: membership.id, roleId: role.id, status: "ACTIVE" },
      select: { id: true },
    });
    if (!assignment) {
      const createdAssignment = await transaction.platformRoleAssignment.create({
        data: {
          id: randomUUID(),
          membershipId: membership.id,
          roleId: role.id,
          assignedByMembershipId: membership.id,
          reason: "Local development testing admin bootstrap",
        },
        select: { id: true },
      });
      await transaction.roleAssignmentHistory.create({
        data: {
          id: randomUUID(),
          platformAssignmentId: createdAssignment.id,
          action: "BOOTSTRAPPED",
          actorPlatformMembershipId: membership.id,
          reason: "Local development testing admin bootstrap",
          changes: { roleId: role.id, roleKey: "PLATFORM_ADMIN" },
        },
      });
      await transaction.authorizationVersion.upsert({
        where: { scopeKey: "PLATFORM" },
        create: { id: randomUUID(), context: "PLATFORM", scopeKey: "PLATFORM", version: 1 },
        update: { version: { increment: 1 } },
      });
    }
  });

  console.info("Local PLATFORM_ADMIN account is ready.");
  console.info(`Email: ${email}`);
  console.info(`Authenticator setup URI: ${totpUri}`);
} finally {
  await prisma.$disconnect();
  await pool.end();
}
