import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { postPayrollRunToAccounting } from "@/server/payroll/payroll.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const run = await postPayrollRunToAccounting(id);
    return successResponse({ run });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
