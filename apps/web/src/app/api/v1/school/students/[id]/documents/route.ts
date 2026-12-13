import { type NextRequest } from "next/server";
import { errorResponse, successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import {
  uploadStudentDocumentOrPhoto,
  verifyStudentDocument,
} from "@/server/students/student-docs-cards-certs.service";

export const dynamic = "force-dynamic";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const form = await request.formData();
    const file = form.get("file");
    if (!file || typeof file === "string") {
      return errorResponse("FILE_REQUIRED", "A file upload field named 'file' is required.", 400);
    }
    const bytes = new Uint8Array(await file.arrayBuffer());
    const category = String(form.get("category") ?? "OTHER");
    const title = String(form.get("title") ?? file.name ?? "Student Document");
    const replaceDocumentId = form.get("replaceDocumentId") ? String(form.get("replaceDocumentId")) : null;

    const uploaded = await uploadStudentDocumentOrPhoto({
      studentId: id,
      category,
      title,
      fileName: file.name || "document.bin",
      mimeType: file.type || "application/octet-stream",
      bytes,
      replaceDocumentId,
    });
    return successResponse(uploaded, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const body = (await request.json()) as { documentId?: string };
    if (!body.documentId) {
      return errorResponse("INVALID_INPUT", "documentId is required.", 400);
    }
    const verified = await verifyStudentDocument(id, body.documentId, {
      verificationStatus: (body as Record<string, unknown>).verificationStatus,
      verificationNotes: (body as Record<string, unknown>).verificationNotes ?? null,
      rejectionReason: (body as Record<string, unknown>).rejectionReason ?? null,
      expiresAt: (body as Record<string, unknown>).expiresAt ?? null,
    });
    return successResponse(verified);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
