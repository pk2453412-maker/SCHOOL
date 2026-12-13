import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { decideLostFoundClaim } from "@/server/operations/front-office.service";
export async function PATCH(request: Request, { params }: { params: Promise<{ itemId: string }> }) {
  try { return successResponse({ item: await decideLostFoundClaim((await params).itemId, await request.json()) }); }
  catch (error) { return handleSchoolApiError(error); }
}
