import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { getLibraryOverview } from "@/server/library/library.service";

export async function GET() {
  try {
    return successResponse({ overview: await getLibraryOverview() });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
