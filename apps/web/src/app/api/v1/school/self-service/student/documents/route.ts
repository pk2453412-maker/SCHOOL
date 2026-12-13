import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { listOwnStudentPortalDocuments } from "@/server/students/student-docs-cards-certs.service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return successResponse(await listOwnStudentPortalDocuments());
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
