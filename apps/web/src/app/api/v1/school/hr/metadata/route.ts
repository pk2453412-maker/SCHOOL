import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { listHrmsMetadata, updateEmployeeNumberConfig } from "@/server/hrms/hrms-org.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const data = await listHrmsMetadata();
    return successResponse(data);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json();
    const updated = await updateEmployeeNumberConfig(body);
    return successResponse(updated);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
