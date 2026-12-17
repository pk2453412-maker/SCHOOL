import "server-only";
import type { PrismaClient } from "@arclivo/database/client";

const TWO_FACTOR_PLATFORM_ROLE_KEY = "SUPER_ADMIN";

export async function getActivePlatformRoleTwoFactorRequirement(
  prisma: PrismaClient,
  userId: string,
  membershipId: string,
): Promise<{ hasActiveRole: boolean; requiresTwoFactor: boolean }> {
  return prisma.$transaction(async (transaction) => {
    await transaction.$queryRaw`SELECT set_config('app.auth_user_id', ${userId}, true)`;
    const assignments = await transaction.platformRoleAssignment.findMany({
      where: {
        membershipId,
        status: "ACTIVE",
        revokedAt: null,
        startsAt: { lte: new Date() },
        OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
        role: { context: "PLATFORM", schoolId: null, isActive: true, archivedAt: null },
      },
      select: { role: { select: { key: true } } },
    });
    return {
      hasActiveRole: assignments.length > 0,
      requiresTwoFactor: assignments.some(
        (assignment) => assignment.role.key === TWO_FACTOR_PLATFORM_ROLE_KEY,
      ),
    };
  });
}
