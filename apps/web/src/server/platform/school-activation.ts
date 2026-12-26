import "server-only";
import type { Prisma } from "@arclivo/database/client";

// Use the same point in time and eligibility rules for the checklist and the locked activation write.
export function activationSelection(now: Date) {
  return {
    provisioningRecord: { select: { status: true } },
    branches: { where: { isActive: true }, select: { id: true }, take: 1 },
    academicSessions: {
      where: { isCurrent: true, status: "ACTIVE" },
      select: { id: true },
      take: 1,
    },
    subscriptions: {
      where: { currentPeriodStart: { lte: now }, OR: [
        { status: "ACTIVE", currentPeriodEnd: { gt: now } },
        { status: "TRIALING", trialEndsAt: { gt: now } },
      ] },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      select: { id: true, status: true },
      take: 1,
    },
    schoolMemberships: {
      where: {
        membershipType: "SCHOOL_OWNER",
        status: "ACTIVE",
        user: { status: "ACTIVE" },
        roleAssignments: {
          some: {
            status: "ACTIVE",
            startsAt: { lte: now },
            OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
            role: { key: "SCHOOL_OWNER", context: "SCHOOL", isActive: true, archivedAt: null },
          },
        },
      },
      select: { id: true },
      take: 1,
    },
  } satisfies Prisma.SchoolSelect;
}

type ActivationRecord = Prisma.SchoolGetPayload<{ select: ReturnType<typeof activationSelection> }>;

export function activationReady(school: ActivationRecord) {
  return school.provisioningRecord?.status === "COMPLETED" &&
    school.branches.length > 0 && school.academicSessions.length > 0 &&
    school.subscriptions.length > 0 && school.schoolMemberships.length > 0;
}
