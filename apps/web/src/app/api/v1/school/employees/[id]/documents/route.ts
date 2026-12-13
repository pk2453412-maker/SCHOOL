import { NextResponse, type NextRequest } from "next/server";
import { errorResponse, successResponse } from "@/server/api-response";
import {
  downloadPrivateEmployeeDocument,
  uploadEmployeePrivateDocument,
  verifyEmployeeDocumentRecord,
} from "@/server/hrms/hrms-employee.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const documentId = new URL(request.url).searchParams.get("documentId");
    if (!documentId) {
      return errorResponse("INVALID_QUERY", "documentId query parameter is required.", 400);
    }
    const doc = await downloadPrivateEmployeeDocument(documentId);
    return new NextResponse(new Uint8Array(doc.buffer), {
      status: 200,
      headers: {
        "Content-Type": doc.mimeType,
        "Content-Disposition": `attachment; filename="${doc.fileName.replace(/"/g, "")}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) {
      return errorResponse("FILE_REQUIRED", "Uploaded file is required.", 400);
    }
    const category = String(form.get("category") ?? "EMPLOYMENT");
    const title = String(form.get("title") ?? file.name);
    const expiresAt = form.get("expiresAt") ? String(form.get("expiresAt")) : null;
    const bytes = new Uint8Array(await file.arrayBuffer());

    const result = await uploadEmployeePrivateDocument({
      employeeId: id,
      category,
      title,
      fileName: file.name,
      mimeType: file.type || "application/octet-stream",
      bytes,
      expiresAt,
    });
    return successResponse(result, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json();
    const { documentId, ...payload } = body as { documentId: string; [key: string]: unknown };
    if (!documentId) {
      return errorResponse("INVALID_INPUT", "documentId is required.", 400);
    }
    const result = await verifyEmployeeDocumentRecord(documentId, payload);
    return successResponse(result);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
