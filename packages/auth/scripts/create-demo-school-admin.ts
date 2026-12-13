import { randomBytes, randomUUID } from "node:crypto";
import { config as loadEnv } from "dotenv";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@arclivo/database/client";
import { Pool } from "pg";
import { hashPassword } from "../src/services/password.service";

loadEnv({ path: resolve(dirname(fileURLToPath(import.meta.url)), "../../../.env") });

if (process.env.NODE_ENV !== "development" || process.env.ALLOW_DEVELOPMENT_SEED !== "true") {
  throw new Error("Demo admin creation requires NODE_ENV=development and ALLOW_DEVELOPMENT_SEED=true");
}

const databaseUrl = process.env.PLATFORM_ADMIN_DATABASE_URL;
if (!databaseUrl) {
  throw new Error("PLATFORM_ADMIN_DATABASE_URL is required for demo admin creation");
}

const pool = new Pool({ connectionString: databaseUrl, max: 1, connectionTimeoutMillis: 1500 });
const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });
const schoolCode = "DEMO-SUNRISE";
const email = "demo-admin@sunrise.example.com";
const username = "demo-admin";
const password = `Test-${randomBytes(24).toString("base64url")}!`;
const now = new Date();

try {
  const school = await prisma.school.findFirst({
    where: { schoolCode, status: "ACTIVE" },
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

  console.info("Development demo school admin is ready. This generated password is shown only once:");
  console.info(`School code: ${schoolCode}`);
  console.info(`Email: ${email}`);
  console.info(`Username: ${username}`);
  console.info(`Password: ${password}`);
} finally {
  await prisma.$disconnect();
  await pool.end();
}
