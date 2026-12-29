import { NextRequest } from "next/server";
import { errorResponse, successResponse } from "@/server/api-response";
import { uploadTeacherLmsPrivateFile } from "@/server/lms/lms-content.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export const dynamic = "force-dynamic";

const ALLOWED_BUCKETS = new Set(["assignments", "notes", "worksheets", "videos", "audio"]);

export async function POST(request: NextRequest) {
  try {
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) {
      return errorResponse("FILE_REQUIRED", "Select a file to upload.", 400);
    }
    const rawBucket = String(
      form.get("bucket") ?? request.nextUrl.searchParams.get("bucket") ?? "assignments",
    )
      .trim()
      .toLowerCase();
    const bucket = (ALLOWED_BUCKETS.has(rawBucket) ? rawBucket : "assignments") as
      | "assignments"
      | "notes"
      | "worksheets"
      | "videos"
      | "audio";
    const buffer = Buffer.from(await file.arrayBuffer());
    const result = await uploadTeacherLmsPrivateFile({
      bucket,
      originalName: file.name || "attachment",
      mimeType: file.type || "application/octet-stream",
      data: buffer,
    });
    return successResponse(result, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
