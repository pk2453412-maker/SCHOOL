import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { getVerifiedGuardianAttendanceDetail } from "@/server/workspace/parent-portal.service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const studentId = request.nextUrl.searchParams.get("studentId") ?? "";
    return successResponse(
      await getVerifiedGuardianAttendanceDetail(
        studentId,
        request.nextUrl.searchParams.get("month"),
        request.nextUrl.searchParams.get("academicSessionId"),
      ),
    );
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
