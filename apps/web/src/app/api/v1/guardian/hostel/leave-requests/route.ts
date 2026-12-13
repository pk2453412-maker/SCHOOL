import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { successResponse } from "@/server/api-response";
import { createGuardianHostelLeaveRequest } from "@/server/operations/hostel.service";

export async function POST(request: Request) {
  try { return successResponse({ leaveRequest: await createGuardianHostelLeaveRequest(await request.json()) }, 201); }
  catch (error) { return handleSchoolApiError(error); }
}
