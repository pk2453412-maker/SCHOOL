import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { createHrmsCustomFieldDefinition, setEmployeeCustomFieldValues } from "@/server/hrms/hrms-org.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const result = await createHrmsCustomFieldDefinition(body);
    return successResponse(result, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function PUT(request: NextRequest) {
  try {
    const body = (await request.json()) as { employeeId: string; values: Record<string, unknown> };
    const result = await setEmployeeCustomFieldValues(body.employeeId, body.values ?? {});
    return successResponse(result);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
