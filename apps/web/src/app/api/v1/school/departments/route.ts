import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { createOrUpdateDepartment, listHrmsMetadata } from "@/server/hrms/hrms-org.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const meta = await listHrmsMetadata();
    return successResponse({ departments: meta.departments });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const created = await createOrUpdateDepartment(body);
    return successResponse(created, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
