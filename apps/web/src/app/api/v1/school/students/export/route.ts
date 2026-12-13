import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { exportAuthorizedStudents } from "@/server/students/student-import-export-reports.service";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const exported = await exportAuthorizedStudents(body);
    return successResponse(exported, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
