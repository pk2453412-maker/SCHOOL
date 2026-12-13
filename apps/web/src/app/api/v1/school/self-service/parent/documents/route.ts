import { type NextRequest } from "next/server";
import { z } from "zod";
import { errorResponse, successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { listGuardianStudentPortalDocuments } from "@/server/students/student-docs-cards-certs.service";

export const dynamic = "force-dynamic";

const requestSchema = z.object({ studentId: z.uuid() }).strict();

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
