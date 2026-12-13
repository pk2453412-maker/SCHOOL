import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { getStudentProfile, updateStudentMasterRecord } from "@/server/students/student-core.service";

export const dynamic = "force-dynamic";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const profile = await getStudentProfile(id);
    return successResponse(profile);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const updated = await updateStudentMasterRecord(id, body);
    return successResponse(updated);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
