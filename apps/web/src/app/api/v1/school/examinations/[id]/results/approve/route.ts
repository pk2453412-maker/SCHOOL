import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { approveResultVersion } from "@/server/examinations/marks-results.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const approval = await approveResultVersion(id, await req.json());
    return successResponse({ approval }, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
