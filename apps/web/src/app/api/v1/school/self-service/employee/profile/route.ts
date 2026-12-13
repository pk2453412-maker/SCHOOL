import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { getOwnEmployeeProfile } from "@/server/workspace/personal-profile.service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return successResponse({ profile: await getOwnEmployeeProfile() });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
