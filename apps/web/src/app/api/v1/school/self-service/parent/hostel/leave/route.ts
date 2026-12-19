import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { submitVerifiedGuardianHostelLeave } from "@/server/workspace/parent-portal.service";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as { studentId?: string; [k: string]: unknown };
    const { studentId = "", ...payload } = body;
    return successResponse(
      await submitVerifiedGuardianHostelLeave(studentId, payload),
      201,
    );
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
