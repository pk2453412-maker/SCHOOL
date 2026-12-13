import { errorResponse, successResponse } from "@/server/api-response";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import { listOwnEmployeePortalDocuments } from "@/server/hrms/employee-self-service-documents.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { listOwnStudentPortalDocuments } from "@/server/students/student-docs-cards-certs.service";

export const dynamic = "force-dynamic";

export async function GET() {
  const actor = await getVerifiedSchoolActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Authentication required.", 401);
  try {
    const [studentDocs, employeeDocs] = await Promise.all([
      listOwnStudentPortalDocuments().catch(() => null),
      listOwnEmployeePortalDocuments().catch(() => null),
    ]);
    return successResponse({
      studentDocuments: studentDocs,
      employeeDocuments: employeeDocs,
    });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
