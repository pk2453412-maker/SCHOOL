import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { getTeacherWorkloadSummary } from "@/server/academics/academics-faculty-calendar.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const sp = new URL(request.url).searchParams;
    return successResponse(
      await getTeacherWorkloadSummary({
        branchId: sp.get("branchId") || undefined,
        academicSessionId: sp.get("academicSessionId") || undefined,
        employeeId: sp.get("employeeId") || undefined,
      }),
    );
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
