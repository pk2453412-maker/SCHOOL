import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { createOrUpdateDepartment, deleteDepartment } from "@/server/hrms/hrms-org.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export const dynamic = "force-dynamic";

export async function PATCH(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const updated = await createOrUpdateDepartment(body, id);
    return successResponse(updated);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function DELETE(_request: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const result = await deleteDepartment(id);
    return successResponse(result);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
