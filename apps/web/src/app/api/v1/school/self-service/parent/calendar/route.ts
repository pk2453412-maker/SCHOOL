import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { getVerifiedGuardianSchoolCalendar } from "@/server/workspace/parent-portal.service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    return successResponse(
      await getVerifiedGuardianSchoolCalendar(
        request.nextUrl.searchParams.get("studentId"),
        request.nextUrl.searchParams.get("month"),
      ),
    );
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
