import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { saveSchoolDocumentBranding } from "@/server/students/student-document-studio.service";

export const dynamic = "force-dynamic";

export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    const updated = await saveSchoolDocumentBranding(body);
    return successResponse(updated);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
