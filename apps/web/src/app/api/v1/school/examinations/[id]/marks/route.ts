import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { getMarksEntryWorkspace } from "@/server/examinations/marks-results.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const componentId = req.nextUrl.searchParams.get("componentId") ?? undefined;
    const workspace = await getMarksEntryWorkspace(id, componentId);
    return successResponse(workspace);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
