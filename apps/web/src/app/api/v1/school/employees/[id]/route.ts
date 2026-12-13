import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { getEmployeeFullProfile } from "@/server/hrms/hrms-employee.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export const dynamic = "force-dynamic";

export async function GET(_request: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const profile = await getEmployeeFullProfile(id);
    return successResponse(profile);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
