import { type NextRequest } from "next/server";
import { z } from "zod";
import { successResponse } from "@/server/api-response";
import { runOperationsTransaction } from "@/server/operations/operations-auth";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

const querySchema = z.object({
  purpose: z.enum(["transport", "hostel"]),
  academicSessionId: z.uuid(),
  search: z.string().trim().max(100).optional(),
});

export async function GET(request: NextRequest) {
  try {
    const { purpose, academicSessionId, search } = querySchema.parse(
      Object.fromEntries(request.nextUrl.searchParams),
    );
    const permission = purpose === "hostel" ? "hostel.assign_beds" : "transport.assign_students";
    const students = await runOperationsTransaction(permission, async (tx, scope) => {
      const rows = await tx.student.findMany({
        where: {
          schoolId: scope.schoolId,
          status: "ACTIVE",
          archivedAt: null,
          enrollments: {
            some: {
              schoolId: scope.schoolId,
              academicSessionId,
              status: "ACTIVE",
              ...(scope.branchId ? { branchId: scope.branchId } : {}),
            },
          },
          ...(search ? {
            OR: [
              { preferredDisplayName: { contains: search, mode: "insensitive" } },
              { admissionNumber: { contains: search, mode: "insensitive" } },
            ],
          } : {}),
        },
        select: { id: true, preferredDisplayName: true, admissionNumber: true },
        orderBy: [{ preferredDisplayName: "asc" }, { id: "asc" }],
        take: 40,
      });
      return rows.map(({ preferredDisplayName, ...student }) => ({ ...student, displayName: preferredDisplayName }));
    });
    return successResponse({ students });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
