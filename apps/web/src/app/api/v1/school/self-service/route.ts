import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { getSelfServiceHome } from "@/server/workspace/self-service.service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return successResponse(await getSelfServiceHome());
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
