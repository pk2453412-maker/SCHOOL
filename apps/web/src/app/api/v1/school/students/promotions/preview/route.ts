import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { previewStudentPromotions } from "@/server/students/enrollment-promotion.service";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const preview = await previewStudentPromotions(body);
    return successResponse(preview);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
