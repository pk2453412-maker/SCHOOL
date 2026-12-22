import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import {
  createEmergencyAlert,
  listEmergencyAlerts,
} from "@/server/operations/transport-ops-extended.service";

export async function GET() {
  try {
    return successResponse({ alerts: await listEmergencyAlerts() });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    return successResponse({ alert: await createEmergencyAlert(await request.json()) }, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
