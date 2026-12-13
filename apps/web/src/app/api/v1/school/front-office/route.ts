import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { listFrontOfficeRecords } from "@/server/operations/front-office.service";
export async function GET(request: NextRequest) {
  try { return successResponse(await listFrontOfficeRecords({ limit: Number(request.nextUrl.searchParams.get("limit") ?? 50) })); }
  catch (error) { return handleSchoolApiError(error); }
}
