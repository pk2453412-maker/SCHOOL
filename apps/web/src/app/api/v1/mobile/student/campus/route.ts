import { successResponse } from "@/server/api-response";
import { getStudentLibraryAndTransportOverview } from "@/server/mobile/mobile-dashboards.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return successResponse(await getStudentLibraryAndTransportOverview());
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
