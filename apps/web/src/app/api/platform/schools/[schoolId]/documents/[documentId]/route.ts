import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { errorResponse, successResponse } from "@/server/api-response";
import { respondPlatformError } from "@/server/platform/platform-api";
import { getSchoolDocumentDownload, verifySchoolDocument } from "@/server/platform/school-documents.service";

type Context = { params: Promise<{ schoolId: string; documentId: string }> };
export async function GET(request: Request, { params }: Context) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Sign in to access this document.", 401);
  const { schoolId, documentId } = await params;
  try {
    const asset = await getSchoolDocumentDownload(actor, schoolId, documentId);
    if (!asset) return errorResponse("NOT_FOUND", "Document unavailable.", 404);
    const inline = new URL(request.url).searchParams.get("view") === "1";
    return new Response(new Uint8Array(asset.bytes), { headers: {
      "Content-Type": asset.mime, "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src 'none'; sandbox",
      "Content-Disposition": (inline ? "inline" : "attachment") + "; filename*=UTF-8''" + encodeURIComponent(asset.filename).replace(/'/g, "%27"),
    } });
  } catch (error) { return respondPlatformError(error); }
}

export async function POST(_request: Request, { params }: Context) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Sign in to verify this document.", 401);
  const { schoolId, documentId } = await params;
  try { return successResponse(await verifySchoolDocument(actor, schoolId, documentId)); }
  catch (error) { return respondPlatformError(error); }
}
