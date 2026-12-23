import { randomBytes, randomUUID } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { config as loadEnv } from "dotenv";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@arclivo/database/client";
import { Pool } from "pg";
import { hashPassword } from "../src/services/password.service";

const qa = process.env.QA_ENVIRONMENT === "isolated-test";
if (!qa) loadEnv({ path: resolve(dirname(fileURLToPath(import.meta.url)), "../../../.env") });

if (process.env.NODE_ENV !== "development" || process.env.ALLOW_DEVELOPMENT_SEED !== "true") {
  throw new Error("Demo admin creation requires NODE_ENV=development and ALLOW_DEVELOPMENT_SEED=true");
}

const databaseUrl = process.env.DATABASE_URL;
const databaseAdmin = process.env.POSTGRES_USER;
const databaseAdminPassword = process.env.POSTGRES_PASSWORD;
if (!databaseUrl || !databaseAdmin || !databaseAdminPassword) {
  throw new Error("Local database admin configuration is required for demo admin creation");
}
const localDatabaseUrl = new URL(databaseUrl);
if (
  localDatabaseUrl.hostname !== "127.0.0.1" ||
  localDatabaseUrl.port !== (qa ? process.env.QA_DATABASE_PORT : "55432") ||
  localDatabaseUrl.pathname !== (qa ? "/arclivo_qa" : "/arclivo_school") ||
  (qa && databaseAdmin !== "arclivo_qa_bootstrap")
) {
  throw new Error("Demo admin creation accepts only the isolated local Arclivo test database");
}
localDatabaseUrl.username = databaseAdmin;
localDatabaseUrl.password = databaseAdminPassword;

const pool = new Pool({ connectionString: localDatabaseUrl.toString(), max: 1, connectionTimeoutMillis: 1500 });
const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });
const schoolCode = process.env.DEMO_SCHOOL_CODE?.trim().toUpperCase() ?? "SPS-DEMO-001";
const email = process.env.DEMO_SCHOOL_ADMIN_EMAIL?.trim().toLowerCase() ?? "school-admin@sunrise-demo.local";
const username = process.env.DEMO_SCHOOL_ADMIN_USERNAME?.trim().toLowerCase() ?? "school-admin";
const password = `Test-${randomBytes(24).toString("base64url")}!`;
const now = new Date();
const credentialsFileName = qa ? ".env.test.mobile-accounts" : ".env.local-demo-accounts";
const credentialsFile = resolve(dirname(fileURLToPath(import.meta.url)), "../../..", credentialsFileName);
const credentialPrefix = qa && schoolCode !== "SPS-DEMO-001"
  ? `QA_${schoolCode.replace(/[^A-Z0-9]/g, "_")}_ADMIN_`
  : "SUNRISE_SCHOOL_ADMIN_";

try {
  if (qa) {
    const [marker] = await prisma.$queryRaw<Array<{ marker: string; instance_id: string }>>`
      SELECT marker, instance_id FROM qa_control.environment_marker WHERE marker_name = 'environment'
    `;
    if (marker?.marker !== "ARCLIVO_QA_ISOLATED_V1" || marker.instance_id !== process.env.QA_DATABASE_INSTANCE_ID) {
      throw new Error("The PostgreSQL instance is missing the expected QA marker");
    }
  }
  const administratorCheck = await prisma.$queryRaw<Array<{ is_superuser: boolean }>>`
    SELECT rolsuper AS is_superuser FROM pg_roles WHERE rolname = current_user
  `;
  if (!administratorCheck[0]?.is_superuser) {
    throw new Error("Demo admin creation requires the local PostgreSQL administrator account");
  }

  const school = await prisma.school.findFirst({
    where: { schoolCode, status: { in: ["PENDING", "ACTIVE"] } },
    select: {
      id: true,
      branches: {
        where: { isActive: true },
        orderBy: [{ isPrimary: "desc" }, { createdAt: "asc" }],
        take: 1,
        select: { id: true },
      },
    },
  });
  if (!school) {
    throw new Error(`Demo school ${schoolCode} not found. Run the development database seed first.`);
  }

  const role = await prisma.role.findFirst({
    where: { key: "SCHOOL_OWNER", context: "SCHOOL", schoolId: null, isActive: true },
    select: { id: true },
  });
  if (!role) {
    throw new Error("School-owner role not found. Run the permissions seed first.");
  }

  const passwordHash = await hashPassword(password);
  await prisma.$transaction(async (transaction) => {
    const user = await transaction.user.upsert({
      where: { normalizedEmail: email },
      create: {
        id: randomUUID(),
        firstName: "Demo",
        lastName: "Administrator",
        displayName: "Demo Administrator",
        email,
        normalizedEmail: email,
        emailVerifiedAt: now,
        status: "ACTIVE",
        passwordChangedAt: now,
      },
      update: {
        firstName: "Demo",
        lastName: "Administrator",
        displayName: "Demo Administrator",
        email,
        emailVerifiedAt: now,
        status: "ACTIVE",
        passwordChangedAt: now,
        archivedAt: null,
      },
      select: { id: true },
    });

    const membership = await transaction.schoolMembership.upsert({
      where: { userId_schoolId: { userId: user.id, schoolId: school.id } },
      create: {
        id: randomUUID(),
        userId: user.id,
        schoolId: school.id,
        schoolUsername: username,
        normalizedSchoolUsername: username,
        membershipType: "SCHOOL_OWNER",
        status: "ACTIVE",
        joinedAt: now,
      },
      update: {
        schoolUsername: username,
        normalizedSchoolUsername: username,
        membershipType: "SCHOOL_OWNER",
        status: "ACTIVE",
        joinedAt: now,
        suspendedAt: null,
      },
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

    const branch = school.branches[0];
    if (branch) {
      await transaction.branchMembership.upsert({
        where: { membershipId_branchId: { membershipId: membership.id, branchId: branch.id } },
        create: {
          id: randomUUID(),
          userId: user.id,
          schoolId: school.id,
          membershipId: membership.id,
          branchId: branch.id,
          isPrimary: true,
          isActive: true,
        },
        update: { isPrimary: true, isActive: true },
      });
    }

    const existingAssignment = await transaction.schoolRoleAssignment.findFirst({
      where: { schoolId: school.id, membershipId: membership.id, roleId: role.id, status: "ACTIVE" },
      select: { id: true },
    });
    if (!existingAssignment) {
      const assignment = await transaction.schoolRoleAssignment.create({
        data: {
          id: randomUUID(),
          schoolId: school.id,
          membershipId: membership.id,
          roleId: role.id,
          assignedByMembershipId: membership.id,
          reason: "Development-only demo administrator",
        },
        select: { id: true },
      });
      await transaction.roleAssignmentHistory.create({
        data: {
          id: randomUUID(),
          schoolAssignmentId: assignment.id,
          schoolId: school.id,
          action: "ASSIGNED",
          actorSchoolMembershipId: membership.id,
          reason: "Development-only demo administrator",
          changes: { roleId: role.id, roleKey: "SCHOOL_OWNER" },
        },
      });
      await transaction.authorizationVersion.upsert({
        where: { schoolId: school.id },
        create: { context: "SCHOOL", scopeKey: school.id, schoolId: school.id, version: 2 },
        update: { version: { increment: 1 } },
      });
    }
  });

  let existing = "";
  try {
    existing = readFileSync(credentialsFile, "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
  }
  const existingLines = existing
    .split(/\r?\n/)
    .filter((line) => !line.startsWith(credentialPrefix));
  writeFileSync(
    credentialsFile,
    `${existingLines.join("\n").replace(/\n+$/, "")}\n` +
      `${credentialPrefix}EMAIL=${email}\n` +
      `${credentialPrefix}USERNAME=${username}\n` +
      `${credentialPrefix}PASSWORD=${password}\n` +
      `${credentialPrefix}CODE=${schoolCode}\n`,
    { encoding: "utf8", mode: 0o600 },
  );
  console.info(`Development school administrator credentials were stored in the ignored ${credentialsFileName} file.`);
  console.info(`School code: ${schoolCode}`);
  console.info(`Email: ${email}`);
  console.info(`Username: ${username}`);
} finally {
  await prisma.$disconnect();
  await pool.end();
}
