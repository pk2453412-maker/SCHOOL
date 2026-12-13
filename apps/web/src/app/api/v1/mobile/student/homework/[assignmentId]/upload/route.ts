import { type NextRequest } from "next/server";
import { errorResponse, successResponse } from "@/server/api-response";
import { uploadStudentHomeworkAttachment } from "@/server/mobile/mobile-dashboards.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export const dynamic = "force-dynamic";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ assignmentId: string }> },
) {
  try {
    const { assignmentId } = await context.params;
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) {
      return errorResponse("FILE_REQUIRED", "Select a file or photo to upload.", 400);
    }
    const buffer = Buffer.from(await file.arrayBuffer());
    const result = await uploadStudentHomeworkAttachment(assignmentId, {
      originalName: file.name || "homework-attachment",
      mimeType: file.type || "application/octet-stream",
      data: buffer,
    });
    return successResponse(result, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
