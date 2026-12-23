import { type NextRequest } from "next/server";
import { errorResponse, successResponse } from "@/server/api-response";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import { getAllowedEmployeeBranchFilterList, runHrmsTransaction } from "@/server/hrms/hrms-auth";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const actor = await getVerifiedSchoolActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Authentication required.", 401);
  try {
    const branchId = new URL(request.url).searchParams.get("branchId") || undefined;
    const data = await runHrmsTransaction(
      "hr.performance.view",
      async (tx, scope) => {
        const branchIds = getAllowedEmployeeBranchFilterList(scope, branchId);
        const items = await tx.$queryRaw<Array<Record<string, unknown>>>`
          SELECT r."id"::text,
                 r."employee_id"::text,
                 e."employee_code",
                 e."display_name",
                 r."review_period_label",
                 r."overall_rating",
                 r."status"::text,
                 r."reviewer_comments",
                 r."development_plan",
                 r."updated_at"::text
          FROM "employee_performance_reviews" r
          INNER JOIN "employees" e
            ON e."id" = r."employee_id" AND e."school_id" = r."school_id"
          WHERE r."school_id" = ${scope.schoolId}::uuid
            AND e."archived_at" IS NULL
            AND (${branchIds === null} OR e."current_branch_id" = ANY(${branchIds ?? []}::uuid[]))
          ORDER BY r."updated_at" DESC
          LIMIT 100
        `;
        return { items };
      },
      { allowSuspendedSchoolReadOnly: true },
    );
    return successResponse(data);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
