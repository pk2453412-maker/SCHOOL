import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { listOwnEmployeePayslips } from "@/server/payroll/payroll.service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return successResponse({ payslips: await listOwnEmployeePayslips() });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
