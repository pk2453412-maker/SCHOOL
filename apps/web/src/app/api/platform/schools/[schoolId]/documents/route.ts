import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { errorResponse, successResponse } from "@/server/api-response";
import { respondPlatformError } from "@/server/platform/platform-api";
import { uploadSchoolControlDocument } from "@/server/platform/school-documents.service";

export async function POST(request: Request, { params }: { params: Promise<{ schoolId: string }> }) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Sign in to manage school documents.", 401);
  if (Number(request.headers.get("Content-Length")) > 11 * 1024 * 1024) return errorResponse("INVALID_INPUT", "The document exceeds 10 MB.", 413);
  const { schoolId } = await params;
  const data = await request.formData().catch(() => null);
  if (!data) return errorResponse("INVALID_INPUT", "Attach a valid document.", 400);
  try { return successResponse(await uploadSchoolControlDocument(actor, schoolId, data), 201); }
  catch (error) { return respondPlatformError(error); }
}
