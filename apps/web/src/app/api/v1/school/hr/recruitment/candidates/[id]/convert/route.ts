import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { convertCandidateToEmployee } from "@/server/hrms/hrms-recruitment.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const converted = await convertCandidateToEmployee(id, body);
    return successResponse(converted, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
