import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { saveTeacherBulkMarksEntries } from "@/server/examinations/marks-results.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ examinationId: string }> },
) {
  try {
    const { examinationId } = await context.params;
    const result = await saveTeacherBulkMarksEntries(examinationId, await req.json());
    return successResponse(result, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
