import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { transitionStudentLifecycle } from "@/server/students/student-core.service";

export const dynamic = "force-dynamic";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const result = await transitionStudentLifecycle(id, body);
    return successResponse(result);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
