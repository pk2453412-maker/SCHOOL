import { successResponse } from "@/server/api-response";
import { listVerifiedOwnStudentResults } from "@/server/examinations/marks-results.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export const dynamic = "force-dynamic";

/** The domain service resolves the student identity from the verified session and filters to published results. */
export async function GET() {
  try {
    const results = await listVerifiedOwnStudentResults();
    return successResponse({ results });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
