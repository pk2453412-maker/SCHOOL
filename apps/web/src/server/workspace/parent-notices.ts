import type { Prisma } from "@arclivo/database/client";

// The caller verifies the active guardian and notice permission before this read.
export async function schoolNoticesForChild(
  tx: Prisma.TransactionClient,
  schoolId: string,
  studentId: string,
  take = 50,
) {
  const now = new Date();
  const enrollments = await tx.studentEnrollment.findMany({
    where: { schoolId, studentId, status: "ACTIVE" },
    select: { branchId: true },
  });
  return tx.schoolNotice.findMany({
    where: {
      schoolId,
      status: "APPROVED",
      isVisible: true,
      archivedAt: null,
      AND: [
        { OR: [{ branchId: null }, { branchId: { in: enrollments.map((e) => e.branchId) } }] },
        { OR: [{ startsAt: null }, { startsAt: { lte: now } }] },
        { OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] },
      ],
    },
    orderBy: { createdAt: "desc" },
    take,
    select: {
      id: true,
      title: true,
      summary: true,
      content: true,
      category: true,
      priority: true,
      createdAt: true,
    },
  });
}

export function schoolNoticeText(content: unknown, summary: string) {
  if (typeof content === "string") return content.trim() || summary;
  if (content && typeof content === "object") {
    const record = content as Record<string, unknown>;
    for (const field of ["body", "text", "description", "content"]) {
      const value = record[field];
      if (typeof value === "string" && value.trim()) return value.trim();
    }
  }
  return summary;
}
