import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { getGeneralLedger } from "@/server/finance/accounting.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const data = await getGeneralLedger({
      accountId: sp.get("accountId") ?? undefined,
      branchId: sp.get("branchId"),
      costCenterId: sp.get("costCenterId"),
      fromDate: sp.get("fromDate") ?? undefined,
      toDate: sp.get("toDate") ?? undefined,
    });
    return successResponse(data);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
