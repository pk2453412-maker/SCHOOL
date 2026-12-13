import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { createGuardianPickupRequest } from "@/server/operations/front-office.service";
export async function POST(request: Request) {
  try { return successResponse({ pickup: await createGuardianPickupRequest(await request.json()) }, 201); }
  catch (error) { return handleSchoolApiError(error); }
}
