import { type NextRequest } from "next/server";
import { errorResponse, successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import {
  createCustomFieldDefinition,
  listCustomFieldDefinitions,
  saveStudentCustomFieldValues,
} from "@/server/students/student-core.service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const fields = await listCustomFieldDefinitions();
    return successResponse({ fields });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const created = await createCustomFieldDefinition(body);
    return successResponse(created, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = (await request.json()) as { studentId?: string; values?: unknown };
    if (!body.studentId) return errorResponse("INVALID_INPUT", "studentId is required.", 400);
    const updated = await saveStudentCustomFieldValues(body.studentId, { values: body.values ?? {} });
    return successResponse(updated);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
