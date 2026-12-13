import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { draftStudentCertificate } from "@/server/students/student-docs-cards-certs.service";

export const dynamic = "force-dynamic";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const drafted = await draftStudentCertificate(id, body);
    return successResponse(drafted, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
