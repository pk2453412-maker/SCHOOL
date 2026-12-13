import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import {
  getAutomationLimitsAndUsage,
  updateAutomationLimits,
} from "@/server/automation/workflow-registry.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return successResponse(await getAutomationLimitsAndUsage());
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json();
    return successResponse(await updateAutomationLimits(body));
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
