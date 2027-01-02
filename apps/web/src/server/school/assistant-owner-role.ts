import "server-only";
import type { Prisma } from "@arclivo/database/client";

export function activeAssistantOwner(schoolId: string, membershipId: string, now: Date) {
  return {
    schoolId,
    membershipId,
    branchId: null,
    status: "ACTIVE",
    revokedAt: null,
    startsAt: { lte: now },
    OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
    role: {
      key: "SCHOOL_OWNER",
      context: "SCHOOL",
      isSystem: true,
      isActive: true,
      archivedAt: null,
    },
  } satisfies Prisma.SchoolRoleAssignmentWhereInput;
}
