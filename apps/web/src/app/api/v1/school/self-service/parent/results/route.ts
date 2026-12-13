import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { listVerifiedGuardianStudentResults } from "@/server/examinations/marks-results.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    return successResponse({
      results: await listVerifiedGuardianStudentResults(
        request.nextUrl.searchParams.get("studentId") ?? undefined,
      ),
    });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
