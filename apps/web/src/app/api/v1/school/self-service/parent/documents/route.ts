import { type NextRequest } from "next/server";
import { z } from "zod";
import { errorResponse, successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { listGuardianStudentPortalDocuments } from "@/server/students/student-docs-cards-certs.service";
import { getVerifiedGuardianUnifiedDocuments } from "@/server/workspace/parent-portal.service";

export const dynamic = "force-dynamic";

const requestSchema = z.object({ studentId: z.uuid() }).strict();

export async function GET(request: NextRequest) {
  try {
    const rawStudentId = request.nextUrl.searchParams.get("studentId") ?? "";
    const studentId = z.string().uuid().parse(rawStudentId);
    const response = successResponse(await getVerifiedGuardianUnifiedDocuments(studentId));
    response.headers.set("Cache-Control", "private, no-store, max-age=0");
    return response;
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const parsed = requestSchema.safeParse(await request.json());
    if (!parsed.success) {
      return errorResponse("INVALID_INPUT", "A valid child ID is required.", 400);
    }
    const response = successResponse(
      await listGuardianStudentPortalDocuments(parsed.data.studentId),
    );
    response.headers.set("Cache-Control", "private, no-store, max-age=0");
    return response;
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
