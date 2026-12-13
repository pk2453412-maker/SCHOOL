import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { convertOnlineApplicationToStudent } from "@/server/students/student-admissions.service";

export const dynamic = "force-dynamic";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const converted = await convertOnlineApplicationToStudent(id, body);
    return successResponse(converted, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
