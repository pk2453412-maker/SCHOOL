import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { getBudgetsAndVariance } from "@/server/finance/accounting.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function GET(req: NextRequest) {
  try {
    const data = await getBudgetsAndVariance(req.nextUrl.searchParams.get("financialYearId") ?? undefined);
    return successResponse(data);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
