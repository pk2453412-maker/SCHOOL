import "server-only";
import { randomUUID } from "node:crypto";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { config as loadEnv } from "dotenv";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import { PrismaClient } from "@arclivo/database/client";

loadEnv({ path: resolve(dirname(fileURLToPath(import.meta.url)), "../../../../.env") });

const connectionString = process.env.DATABASE_MIGRATION_URL;
const ownerMembershipId = process.env.PLATFORM_OWNER_MEMBERSHIP_ID;
const operatorMembershipId = process.env.PLATFORM_BOOTSTRAP_ACTOR_MEMBERSHIP_ID;
const approvalReference = process.env.PLATFORM_BOOTSTRAP_APPROVAL_REFERENCE?.trim();
if (
  !connectionString?.startsWith("postgresql://") ||
  !ownerMembershipId ||
  !operatorMembershipId ||
  !approvalReference ||
  approvalReference.length < 5 ||
  approvalReference.length > 500
) {
  throw new Error(
    "Set DATABASE_MIGRATION_URL, PLATFORM_OWNER_MEMBERSHIP_ID, PLATFORM_BOOTSTRAP_ACTOR_MEMBERSHIP_ID, and PLATFORM_BOOTSTRAP_APPROVAL_REFERENCE.",
  );
}

const pool = new Pool({ connectionString, max: 1, connectionTimeoutMillis: 1500 });
const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

try {
  const rows = await prisma.$queryRaw<Array<{ is_migrator: boolean }>>`
    SELECT pg_has_role(current_user, 'arclivo_migrator', 'MEMBER') AS is_migrator
  `;
  if (!rows[0]?.is_migrator) {
    throw new Error("Platform owner bootstrap requires the arclivo_migrator database role.");
  }

  await prisma.$transaction(async (transaction) => {
    await transaction.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended('arclivo:platform-owner', 0))`;
    const now = new Date();
    const [target, operator, role] = await Promise.all([
      transaction.platformMembership.findFirst({
        where: {
          id: ownerMembershipId,
          status: "ACTIVE",
          user: { status: "ACTIVE" },
        },
        select: {
          id: true,
          userId: true,
          user: {
            select: {
              twoFactorMethods: {
                where: { isEnabled: true },
                select: { id: true },
                take: 1,
              },
            },
          },
        },
      }),
      transaction.platformMembership.findFirst({
        where: {
          id: operatorMembershipId,
          status: "ACTIVE",
          user: { status: "ACTIVE" },
        },
        select: { id: true, userId: true },
      }),
      transaction.role.findFirst({
        where: { key: "SUPER_ADMIN", context: "PLATFORM", schoolId: null, isSystem: true, isActive: true },
        select: { id: true },
      }),
    ]);
    if (!target || target.user.twoFactorMethods.length === 0) {
      throw new Error("The target owner membership must be active and have two-factor authentication enabled.");
    }
    if (!operator || operator.userId === target.userId) {
      throw new Error("The bootstrap operator must be a different active platform member.");
    }
    if (!role) {
      throw new Error("The versioned Super Admin role template has not been seeded.");
    }

    const existingOwner = await transaction.platformRoleAssignment.findFirst({
      where: {
        status: "ACTIVE",
        startsAt: { lte: now },
        OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
        roleId: role.id,
        membership: { status: "ACTIVE", user: { status: "ACTIVE" } },
      },
      select: { id: true },
    });
    if (existingOwner) {
      throw new Error("An active platform owner already exists; bootstrap is not permitted.");
    }

    const assignment = await transaction.platformRoleAssignment.create({
      data: {
        id: randomUUID(),
        membershipId: target.id,
        roleId: role.id,
        assignedByMembershipId: operator.id,
        reason: `Approved owner bootstrap: ${approvalReference}`,
      },
      select: { id: true },
    });
    await transaction.roleAssignmentHistory.create({
      data: {
        id: randomUUID(),
        platformAssignmentId: assignment.id,
        action: "BOOTSTRAPPED",
        actorPlatformMembershipId: operator.id,
        reason: `Approved owner bootstrap: ${approvalReference}`,
        changes: { targetMembershipId: target.id },
      },
    });
    const version = await transaction.authorizationVersion.update({
      where: { scopeKey: "PLATFORM" },
      data: { version: { increment: 1 } },
      select: { version: true },
    });
    if (!Number.isSafeInteger(version.version)) {
      throw new Error("Platform authorization version could not be invalidated.");
    }
  });
  console.info("The approved platform owner assignment was created.");
} finally {
  await prisma.$disconnect();
  await pool.end();
}
