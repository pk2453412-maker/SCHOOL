import { successResponse } from "@/server/api-response";
import { getExaminationCreationOptions } from "@/server/examinations/examinations-queries.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function GET() {
  try {
    const options = await getExaminationCreationOptions();
    return successResponse(options);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
