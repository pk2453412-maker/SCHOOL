import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { createLearningMaterial, listLearningMaterials } from "@/server/lms/lms-content.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function GET(req: NextRequest) {
  try {
    const subjectId = req.nextUrl.searchParams.get("subjectId") ?? undefined;
    const studentId = req.nextUrl.searchParams.get("studentId") ?? undefined;
    const materials = await listLearningMaterials(subjectId, studentId);
    return successResponse({ materials });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const contentType = req.headers.get("content-type") ?? "";
    if (contentType.includes("multipart/form-data")) {
      const form = await req.formData();
      const rawJson = form.get("metadata");
      const fileEntry = form.get("file");
      const payload = typeof rawJson === "string" ? JSON.parse(rawJson) : {};
      const buf = fileEntry instanceof File ? Buffer.from(await fileEntry.arrayBuffer()) : null;
      const material = await createLearningMaterial(payload, buf);
      return successResponse({ material }, 201);
    }
    const body = await req.json();
    const material = await createLearningMaterial(body, null);
    return successResponse({ material }, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
