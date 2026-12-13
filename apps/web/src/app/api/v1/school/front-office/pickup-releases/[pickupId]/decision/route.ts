import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { rejectStudentPickup } from "@/server/operations/front-office.service";
export async function PATCH(request: Request, { params }: { params: Promise<{ pickupId: string }> }) {
  try { return successResponse({ pickup: await rejectStudentPickup((await params).pickupId, await request.json()) }); }
  catch (error) { return handleSchoolApiError(error); }
}
