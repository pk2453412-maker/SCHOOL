import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { errorResponse, successResponse } from "@/server/api-response";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import { uploadSchoolSupportAttachment, SchoolSupportError } from "@/server/school/school-support.service";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest, context: { params: Promise<{ ticketId: string }> }) {
  const actor = await getVerifiedSchoolActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Authentication required.", 401);
  const form = await request.formData();
  const file = form.get("file");
  if (!(file instanceof File)) return errorResponse("INVALID_INPUT", "A support attachment file is required.", 400);
  if (file.size > 10 * 1024 * 1024) return errorResponse("INVALID_ATTACHMENT", "Support attachments may not exceed 10 MB.", 400);
  try {
    const { ticketId } = await context.params;
    const bytes = Buffer.from(await file.arrayBuffer());
    const data = await uploadSchoolSupportAttachment(actor, ticketId, file.name, file.type || "application/octet-stream", bytes);
    return successResponse(data, 201);
  } catch (error) {
    if (error instanceof SchoolSupportError) return errorResponse(error.code, error.message, error.status);
    throw error;
  }
}
