import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { successResponse } from "@/server/api-response";
import { markHostelAttendance } from "@/server/operations/hostel.service";

export async function POST(request: Request) {
  try { return successResponse({ attendance: await markHostelAttendance(await request.json()) }, 201); }
  catch (error) { return handleSchoolApiError(error); }
}
