import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { getOwnStudentExtendedProfile } from "@/server/workspace/student-portal.service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const academicSessionId = request.nextUrl.searchParams.get("academicSessionId");
    return successResponse({ profile: await getOwnStudentExtendedProfile(academicSessionId) });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
