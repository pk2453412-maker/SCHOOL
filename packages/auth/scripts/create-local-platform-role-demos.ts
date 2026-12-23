import "server-only";
import { randomBytes, randomUUID } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { config as loadEnv } from "dotenv";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@arclivo/database/client";
import { Pool } from "pg";
import { TOTP } from "otpauth";
import { encryptTotpSecret } from "../src/services/two-factor.service";
import { hashPassword } from "../src/services/password.service";

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
const qa = process.env.QA_ENVIRONMENT === "isolated-test";
if (!qa) loadEnv({ path: resolve(projectRoot, ".env") });

if (process.env.NODE_ENV !== "development" || process.env.ALLOW_DEVELOPMENT_SEED !== "true") {
  throw new Error("Local platform role demos require NODE_ENV=development and ALLOW_DEVELOPMENT_SEED=true");
}

const databaseUrl = process.env.DATABASE_URL;
const databaseAdmin = process.env.POSTGRES_USER;
const databaseAdminPassword = process.env.POSTGRES_PASSWORD;
if (!databaseUrl || !databaseAdmin || !databaseAdminPassword) {
  throw new Error("Set local DATABASE_URL, POSTGRES_USER, and POSTGRES_PASSWORD in .env.");
}

const connectionUrl = new URL(databaseUrl);
if (!["localhost", "127.0.0.1", "::1"].includes(connectionUrl.hostname)) {
  throw new Error("Local role demos only connect to a localhost database.");
}
if (qa && (connectionUrl.hostname !== "127.0.0.1" ||
    connectionUrl.pathname !== "/arclivo_qa" || connectionUrl.port !== process.env.QA_DATABASE_PORT ||
    databaseAdmin !== "arclivo_qa_bootstrap")) {
  throw new Error("QA role fixtures require the dedicated QA database.");
}
connectionUrl.hostname = "127.0.0.1";
connectionUrl.username = databaseAdmin;
connectionUrl.password = databaseAdminPassword;

const localAccounts = [
  {
    roleKey: "SUPER_ADMIN",
    firstName: "Demo",
    lastName: "Super Admin",
    displayName: "Demo Super Admin",
    email: (process.env.PLATFORM_SUPER_ADMIN_DEMO_EMAIL ?? "pk7209559+superadmin@gmail.com").trim().toLowerCase(),
    requiresTwoFactor: true,
  },
  {
    roleKey: "PLATFORM_ADMIN",
    firstName: "Demo",
    lastName: "Platform Admin",
    displayName: "Demo Platform Admin",
    email: (process.env.PLATFORM_ADMIN_DEMO_EMAIL ?? "pk7209559+platformadmin@gmail.com").trim().toLowerCase(),
    requiresTwoFactor: false,
  },
  {
    roleKey: "SALES_EXECUTIVE",
    firstName: "Demo",
    lastName: "Sales Executive",
    displayName: "Demo Sales Executive",
    email: (process.env.PLATFORM_SALES_DEMO_EMAIL ?? "pk7209559+sales-demo@gmail.com").trim().toLowerCase(),
    requiresTwoFactor: false,
  },
  {
    roleKey: "SUPPORT_EXECUTIVE",
    firstName: "Demo",
    lastName: "Support Executive",
    displayName: "Demo Support Executive",
    email: (process.env.PLATFORM_SUPPORT_DEMO_EMAIL ?? "pk7209559+support@gmail.com").trim().toLowerCase(),
    requiresTwoFactor: false,
  },
  {
    roleKey: "BILLING_MANAGER",
    firstName: "Demo",
    lastName: "Billing Manager",
    displayName: "Demo Billing Manager",
    email: (process.env.PLATFORM_BILLING_DEMO_EMAIL ?? "pk7209559+billing-demo@gmail.com").trim().toLowerCase(),
    requiresTwoFactor: false,
  },
] as const;
const accounts = qa
  ? [
      ...localAccounts.map((account) => ({
        ...account,
        email: `phase15-${account.roleKey.toLowerCase().replaceAll("_", "-")}@arclivo.invalid`,
      })),
      {
        roleKey: "WEBSITE_DESIGNER" as const,
        firstName: "Demo",
        lastName: "Website Designer",
        displayName: "Demo Website Designer",
        email: "phase15-website-designer@arclivo.invalid",
        requiresTwoFactor: false,
      },
    ]
  : localAccounts;

if (accounts.some(({ email }) => !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) || new Set(accounts.map(({ email }) => email)).size !== accounts.length) {
  throw new Error("The local platform demo emails are invalid or duplicated.");
}

const pool = new Pool({ connectionString: connectionUrl.toString(), max: 1, connectionTimeoutMillis: 2000 });
const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });
const credentialsFile = resolve(projectRoot, qa ? ".env.test.platform-accounts" : ".env.local-demo-accounts");
const now = new Date();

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
  if (qa) {
    const [identity] = await prisma.$queryRaw<Array<{ marker: string; instance_id: string }>>`
      SELECT marker, instance_id FROM qa_control.environment_marker WHERE marker_name = 'environment'
    `;
    if (identity?.marker !== "ARCLIVO_QA_ISOLATED_V1" || identity.instance_id !== process.env.QA_DATABASE_INSTANCE_ID) {
      throw new Error("The fixture database does not match the isolated QA instance.");
    }
  }
  const adminCheck = await prisma.$queryRaw<Array<{ is_superuser: boolean }>>`
    SELECT rolsuper AS is_superuser FROM pg_roles WHERE rolname = current_user
  `;
  if (!adminCheck[0]?.is_superuser) {
    throw new Error("Local platform role demo creation requires the local PostgreSQL administrator account.");
  }

  const prepared: Array<{ roleKey: string; email: string; password: string; totpSecret?: string }> = [];
  let contents = await readFile(credentialsFile, "utf8").catch(() => "# Local-only platform role demo accounts\n");

  for (const account of accounts) {
    const role = await prisma.role.findFirst({
      where: {
        key: account.roleKey,
        context: "PLATFORM",
        schoolId: null,
        isSystem: true,
        isActive: true,
        archivedAt: null,
      },
      select: { id: true, requiresTwoFactor: true },
    });
    if (!role || role.requiresTwoFactor !== account.requiresTwoFactor) {
      throw new Error(`The active ${account.roleKey} role template is missing or has unexpected 2FA settings.`);
    }

    const existing = await prisma.user.findUnique({
      where: { normalizedEmail: account.email },
      select: {
        id: true,
        platformMemberships: { select: { type: true } },
        schoolMemberships: { select: { id: true }, take: 1 },
      },
    });
    if (existing && (existing.platformMemberships.some(({ type }) => type !== account.roleKey) || existing.schoolMemberships.length > 0)) {
      throw new Error(`The configured ${account.roleKey} demo email is already used by another membership.`);
    }

    const passwordVariable = `PLATFORM_${account.roleKey}_DEMO_PASSWORD`;
    const password = getEnvValue(contents, passwordVariable) ?? randomBytes(32).toString("base64url");
    const passwordHash = await hashPassword(password);
    const totpSecret = account.requiresTwoFactor
      ? getEnvValue(contents, `PLATFORM_${account.roleKey}_DEMO_TOTP_SECRET`)
        ?? new TOTP({ issuer: process.env.APP_NAME ?? "Arclivo School Cloud", label: account.email }).secret.base32
      : undefined;
    const encryptedSecret = totpSecret ? await encryptTotpSecret(totpSecret) : undefined;

    await prisma.$transaction(async (transaction) => {
      const user = await transaction.user.upsert({
        where: { normalizedEmail: account.email },
        create: {
          id: randomUUID(),
          firstName: account.firstName,
          lastName: account.lastName,
          displayName: account.displayName,
          email: account.email,
          normalizedEmail: account.email,
          emailVerifiedAt: now,
          status: "ACTIVE",
          passwordChangedAt: now,
        },
        update: {
          firstName: account.firstName,
          lastName: account.lastName,
          displayName: account.displayName,
          emailVerifiedAt: now,
          status: "ACTIVE",
          archivedAt: null,
          passwordChangedAt: now,
        },
        select: { id: true },
      });

      const membership = await transaction.platformMembership.upsert({
        where: { userId_type: { userId: user.id, type: account.roleKey } },
        create: { id: randomUUID(), userId: user.id, type: account.roleKey, status: "ACTIVE" },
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

      if (encryptedSecret) {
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
      }

      const assignment = await transaction.platformRoleAssignment.findFirst({
        where: { membershipId: membership.id, roleId: role.id, status: "ACTIVE", revokedAt: null },
        select: { id: true },
      });
      if (!assignment) {
        const createdAssignment = await transaction.platformRoleAssignment.create({
          data: {
            id: randomUUID(),
            membershipId: membership.id,
            roleId: role.id,
            assignedByMembershipId: membership.id,
            reason: "Local development role demo bootstrap",
          },
          select: { id: true },
        });
        await transaction.roleAssignmentHistory.create({
          data: {
            id: randomUUID(),
            platformAssignmentId: createdAssignment.id,
            action: "BOOTSTRAPPED",
            actorPlatformMembershipId: membership.id,
            reason: "Local development role demo bootstrap",
            changes: { roleId: role.id, roleKey: account.roleKey },
          },
        });
        await transaction.authorizationVersion.upsert({
          where: { scopeKey: "PLATFORM" },
          create: { id: randomUUID(), context: "PLATFORM", scopeKey: "PLATFORM", version: 1 },
          update: { version: { increment: 1 } },
        });
      }
    });

    contents = setEnvValue(contents, `PLATFORM_${account.roleKey}_DEMO_EMAIL`, account.email);
    contents = setEnvValue(contents, passwordVariable, password);
    if (totpSecret) contents = setEnvValue(contents, `PLATFORM_${account.roleKey}_DEMO_TOTP_SECRET`, totpSecret);
    prepared.push({ roleKey: account.roleKey, email: account.email, password, ...(totpSecret ? { totpSecret } : {}) });
  }

  await writeFile(credentialsFile, contents, { encoding: "utf8", mode: 0o600 });
  if (qa) console.info(`${prepared.length} fictional QA platform accounts are ready.`);
  else console.info(JSON.stringify({ accounts: prepared }, null, 2));
} finally {
  await prisma.$disconnect();
  await pool.end();
}
