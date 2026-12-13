import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { getStudentFinancialLedger } from "@/server/finance/fees.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const data = await getStudentFinancialLedger(id);
    return successResponse(data);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
