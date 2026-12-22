import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { hostelResidentAction } from "@/server/operations/hostel-workspace.service";
export async function POST(request: NextRequest) {
  try {
    return successResponse(await hostelResidentAction("check-in", await request.json()));
  } catch (e) {
    return handleSchoolApiError(e);
  }
}
