import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import {
  acknowledgeDriverSafetyTraining,
  getDriverSafetyAndTraining,
} from "@/server/operations/driver-portal-extensions.service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return successResponse(await getDriverSafetyAndTraining());
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    return successResponse(await acknowledgeDriverSafetyTraining(await request.json()), 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
