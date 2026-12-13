import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { getOutstandingFeesAndAging } from "@/server/finance/fees.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function GET(req: NextRequest) {
  try {
    const data = await getOutstandingFeesAndAging({
      branchId: req.nextUrl.searchParams.get("branchId"),
    });
    return successResponse(data);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
