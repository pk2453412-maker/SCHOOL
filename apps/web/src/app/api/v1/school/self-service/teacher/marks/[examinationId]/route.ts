import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { getTeacherMarksEntryWorkspace } from "@/server/examinations/marks-results.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ examinationId: string }> },
) {
  try {
    const { examinationId } = await context.params;
    const params = req.nextUrl.searchParams;
    const workspace = await getTeacherMarksEntryWorkspace(
      examinationId,
      params.get("componentId") ?? undefined,
      params.get("scopeKey") ?? undefined,
    );
    return successResponse(workspace);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
