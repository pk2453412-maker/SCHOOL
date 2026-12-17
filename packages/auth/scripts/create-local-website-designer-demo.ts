import "server-only";
import { randomBytes, randomUUID } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { config as loadEnv } from "dotenv";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@arclivo/database/client";
import { Pool } from "pg";
import { hashPassword } from "../src/services/password.service";

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
loadEnv({ path: resolve(projectRoot, ".env") });

if (process.env.NODE_ENV !== "development" || process.env.ALLOW_DEVELOPMENT_SEED !== "true") {
  throw new Error("Local Website Designer demo creation requires development seed mode.");
}

const databaseUrl = process.env.DATABASE_URL;
const databaseAdmin = process.env.POSTGRES_USER;
const databaseAdminPassword = process.env.POSTGRES_PASSWORD;
if (!databaseUrl || !databaseAdmin || !databaseAdminPassword) {
  throw new Error("Set the local PostgreSQL connection and administrator credentials in .env.");
}

const connectionUrl = new URL(databaseUrl);
if (!["localhost", "127.0.0.1", "::1"].includes(connectionUrl.hostname)) {
  throw new Error("Local Website Designer demos only connect to a localhost database.");
}
connectionUrl.hostname = "127.0.0.1";
connectionUrl.username = databaseAdmin;
connectionUrl.password = databaseAdminPassword;

const roleKey = "WEBSITE_DESIGNER";
const email = (process.env.PLATFORM_WEBSITE_DESIGNER_DEMO_EMAIL ?? "website-designer@arclivo.local")
  .trim()
  .toLowerCase();
const schoolCode = "SPS-DEMO-001";
if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  throw new Error("The local Website Designer demo email is invalid.");
}

const pool = new Pool({ connectionString: connectionUrl.toString(), max: 1, connectionTimeoutMillis: 10_000 });
const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });
const credentialsFile = resolve(projectRoot, ".env.local-demo-accounts");

function setEnvValue(contents: string, name: string, value: string): string {
  const line = `${name}=${JSON.stringify(value)}`;
  const expression = new RegExp(`^${name}=.*$`, "m");
  return expression.test(contents) ? contents.replace(expression, line) : `${contents.trimEnd()}\n${line}\n`;
}

function getEnvValue(contents: string, name: string): string | undefined {
  const match = new RegExp(`^${name}=(.*)$`, "m").exec(contents);
  if (!match) return undefined;
  try {
    const parsed: unknown = JSON.parse(match[1]);
    return typeof parsed === "string" ? parsed : undefined;
  } catch {
    return match[1];
  }
}

try {
  const adminCheck = await prisma.$queryRaw<Array<{ is_superuser: boolean }>>`
    SELECT rolsuper AS is_superuser FROM pg_roles WHERE rolname = current_user
  `;
  if (!adminCheck[0]?.is_superuser) {
    throw new Error("Local Website Designer demo creation requires the local PostgreSQL administrator account.");
  }

  const [role, school] = await Promise.all([
    prisma.role.findFirst({
      where: {
        key: roleKey,
        context: "PLATFORM",
        schoolId: null,
        isSystem: true,
        isActive: true,
        archivedAt: null,
      },
      select: { id: true, requiresTwoFactor: true },
    }),
    prisma.school.findUnique({
      where: { schoolCode },
      select: { id: true, website: { select: { id: true } } },
    }),
  ]);
  if (!role || role.requiresTwoFactor) {
    throw new Error("The active Website Designer role is missing or requires additional MFA setup.");
  }
  if (!school?.website) {
    throw new Error(`The local school website for ${schoolCode} was not found.`);
  }

  const existing = await prisma.user.findUnique({
    where: { normalizedEmail: email },
    select: {
      id: true,
      platformMemberships: { select: { id: true, type: true } },
      schoolMemberships: { select: { id: true }, take: 1 },
      twoFactorMethods: { select: { isEnabled: true } },
    },
  });
  if (
    existing &&
    (existing.platformMemberships.some(({ type }) => type !== roleKey) ||
      existing.schoolMemberships.length > 0 ||
      existing.twoFactorMethods.some(({ isEnabled }) => isEnabled))
  ) {
    throw new Error("The configured Website Designer email is already used by another or MFA-protected account.");
  }

  const contents = await readFile(credentialsFile, "utf8").catch(() => "# Local-only demo accounts\n");
  const passwordVariable = "PLATFORM_WEBSITE_DESIGNER_DEMO_PASSWORD";
  const password = getEnvValue(contents, passwordVariable) ?? randomBytes(32).toString("base64url");
  const passwordHash = await hashPassword(password);
  const now = new Date();

  await prisma.$transaction(async (transaction) => {
    const user = await transaction.user.upsert({
      where: { normalizedEmail: email },
      create: {
        id: randomUUID(),
        firstName: "Demo",
        lastName: "Website Designer",
        displayName: "Demo Website Designer",
        email,
        normalizedEmail: email,
        emailVerifiedAt: now,
        status: "ACTIVE",
        passwordChangedAt: now,
      },
      update: {
        firstName: "Demo",
        lastName: "Website Designer",
        displayName: "Demo Website Designer",
        emailVerifiedAt: now,
        status: "ACTIVE",
        archivedAt: null,
        passwordChangedAt: now,
      },
      select: { id: true },
    });

    const membership = await transaction.platformMembership.upsert({
      where: { userId_type: { userId: user.id, type: roleKey } },
      create: { id: randomUUID(), userId: user.id, type: roleKey, status: "ACTIVE" },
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

    const assignment = await transaction.platformRoleAssignment.findFirst({
      where: { membershipId: membership.id, roleId: role.id, status: "ACTIVE", revokedAt: null },
      select: { id: true },
    });
    if (!assignment) {
      const created = await transaction.platformRoleAssignment.create({
        data: {
          id: randomUUID(),
          membershipId: membership.id,
          roleId: role.id,
          assignedByMembershipId: membership.id,
          reason: "Local development Website Designer demo bootstrap",
        },
        select: { id: true },
      });
      await transaction.roleAssignmentHistory.create({
        data: {
          id: randomUUID(),
          platformAssignmentId: created.id,
          action: "BOOTSTRAPPED",
          actorPlatformMembershipId: membership.id,
          reason: "Local development Website Designer demo bootstrap",
          changes: { roleId: role.id, roleKey },
        },
      });
      await transaction.authorizationVersion.upsert({
        where: { scopeKey: "PLATFORM" },
        create: { id: randomUUID(), context: "PLATFORM", scopeKey: "PLATFORM", version: 1 },
        update: { version: { increment: 1 } },
      });
    }

    await transaction.websiteDesignerAssignment.upsert({
      where: {
        websiteId_platformMembershipId: {
          websiteId: school.website!.id,
          platformMembershipId: membership.id,
        },
      },
      create: {
        id: randomUUID(),
        schoolId: school.id,
        websiteId: school.website!.id,
        platformMembershipId: membership.id,
        isActive: true,
        notes: "Local-only demo assignment for Sunrise Public School website review.",
      },
      update: {
        isActive: true,
        revokedAt: null,
        notes: "Local-only demo assignment for Sunrise Public School website review.",
      },
    });
  });

  let nextContents = setEnvValue(contents, "PLATFORM_WEBSITE_DESIGNER_DEMO_EMAIL", email);
  nextContents = setEnvValue(nextContents, passwordVariable, password);
  await writeFile(credentialsFile, nextContents, { encoding: "utf8", mode: 0o600 });
  console.info(JSON.stringify({ created: true, role: roleKey, websiteAssigned: true, schoolCode }));
} finally {
  await prisma.$disconnect();
  await pool.end();
}
