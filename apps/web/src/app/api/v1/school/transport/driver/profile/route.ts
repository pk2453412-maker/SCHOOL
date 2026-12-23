import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import {
  getDriverProfileDetails,
  updateDriverProfileDetails,
} from "@/server/operations/driver-portal-extensions.service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return successResponse(await getDriverProfileDetails());
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    return successResponse(await updateDriverProfileDetails(await request.json()));
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
