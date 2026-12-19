import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { getTeacherScopedStudentProfile } from "@/server/workspace/teacher-portal.service";

export const dynamic = "force-dynamic";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    return successResponse(await getTeacherScopedStudentProfile(id));
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
