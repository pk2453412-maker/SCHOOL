import { successResponse } from "@/server/api-response";
import { getAuthenticatedMobileBootstrap } from "@/server/mobile/mobile-core.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const response=successResponse(await getAuthenticatedMobileBootstrap());
    response.headers.set("Cache-Control","private, no-store");
    return response;
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
