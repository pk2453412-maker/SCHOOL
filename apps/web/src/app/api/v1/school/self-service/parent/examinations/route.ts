import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { getVerifiedGuardianExaminationsOverview } from "@/server/workspace/parent-portal.service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    return successResponse(
      await getVerifiedGuardianExaminationsOverview(
        request.nextUrl.searchParams.get("studentId"),
        request.nextUrl.searchParams.get("academicSessionId"),
      ),
    );
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
