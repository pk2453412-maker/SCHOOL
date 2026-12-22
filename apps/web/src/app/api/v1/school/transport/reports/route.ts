import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { getTransportReportsBundle } from "@/server/operations/transport-ops-extended.service";

export async function GET(request: NextRequest) {
  try {
    const sp = request.nextUrl.searchParams;
    const report = await getTransportReportsBundle({
      dateFrom: sp.get("dateFrom") ?? undefined,
      dateTo: sp.get("dateTo") ?? undefined,
      branchId: sp.get("branchId") ?? undefined,
    });
    return successResponse({ report });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
