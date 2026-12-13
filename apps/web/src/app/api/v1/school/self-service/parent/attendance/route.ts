import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { getVerifiedGuardianAttendance } from "@/server/workspace/guardian-attendance.service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    return successResponse(
      await getVerifiedGuardianAttendance(
        request.nextUrl.searchParams.get("month") ?? undefined,
        request.nextUrl.searchParams.get("studentId") ?? undefined,
      ),
    );
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
