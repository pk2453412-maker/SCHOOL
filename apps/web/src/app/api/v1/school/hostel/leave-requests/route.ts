import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { listHostelLeaveRequests } from "@/server/operations/hostel.service";
import { listHostelLeaveQuerySchema } from "@arclivo/operations/hostel";

export async function GET(request: NextRequest) {
  try { const query = listHostelLeaveQuerySchema.parse(Object.fromEntries(request.nextUrl.searchParams)); return successResponse({ requests: await listHostelLeaveRequests(query) }); }
  catch (error) { return handleSchoolApiError(error); }
}
