import { successResponse } from "@/server/api-response";
import { listTeacherMarksExaminations } from "@/server/examinations/marks-results.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function GET() {
  try {
    const examinations = await listTeacherMarksExaminations();
    return successResponse({ examinations });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
