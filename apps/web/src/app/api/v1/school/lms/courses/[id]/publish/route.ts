import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { publishOrCopyCourse } from "@/server/lms/lms-content.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function POST(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const body = await req.json();
    const course = await publishOrCopyCourse(id, body);
    return successResponse({ course });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
