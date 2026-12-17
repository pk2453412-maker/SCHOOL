import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { getStudentDocumentStudioContext } from "@/server/students/student-document-studio.service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const modeParam = new URL(request.url).searchParams.get("mode");
    const mode = modeParam === "certificates" ? "certificates" : "id-cards";
    const data = await getStudentDocumentStudioContext(mode);
    return successResponse(data);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
