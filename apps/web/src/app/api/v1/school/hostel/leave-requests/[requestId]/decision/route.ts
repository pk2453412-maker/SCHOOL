import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { successResponse } from "@/server/api-response";
import { approveHostelLeaveRequest } from "@/server/operations/hostel.service";

export async function PATCH(request: Request, context: { params: Promise<{ requestId: string }> }) {
  try { const { requestId } = await context.params; return successResponse({ leaveRequest: await approveHostelLeaveRequest(requestId, await request.json()) }); }
  catch (error) { return handleSchoolApiError(error); }
}
