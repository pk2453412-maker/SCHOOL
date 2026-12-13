import { successResponse } from "@/server/api-response";
import { getAuthenticatedMobileBootstrap } from "@/server/mobile/mobile-core.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return successResponse(await getAuthenticatedMobileBootstrap());
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
