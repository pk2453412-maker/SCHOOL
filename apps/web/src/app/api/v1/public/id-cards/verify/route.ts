import { type NextRequest } from "next/server";
import { errorResponse, successResponse } from "@/server/api-response";
import { verifyPublicStudentIdCardQr } from "@/server/students/student-docs-cards-certs.service";
import { StudentServiceError } from "@/server/students/student-auth";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const sp = new URL(request.url).searchParams;
    const ref = sp.get("ref") ?? "";
    const token = sp.get("t") ?? "";
    const callerKey =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      request.headers.get("user-agent")?.slice(0, 48) ||
      "anonymous";
    const result = await verifyPublicStudentIdCardQr(ref, token, callerKey);
    return successResponse(result);
  } catch (error) {
    if (error instanceof StudentServiceError) {
      return errorResponse(error.code, error.message, error.status);
    }
    return errorResponse("INTERNAL_ERROR", "Verification request could not be completed.", 500);
  }
}
