import { NextResponse, type NextRequest } from "next/server";
import { errorResponse, successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import {
  readSchoolDocumentBrandingAsset,
  uploadSchoolDocumentBrandingAsset,
} from "@/server/students/student-document-studio.service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const kindParam = new URL(request.url).searchParams.get("kind");
    const kind = kindParam === "signature" ? "signature" : kindParam === "seal" ? "seal" : "logo";
    const file = await readSchoolDocumentBrandingAsset(kind);
    return new NextResponse(new Uint8Array(file.buffer), {
      status: 200,
      headers: {
        "Content-Type": file.mimeType,
        "Content-Disposition": `inline; filename="${encodeURIComponent(file.fileName)}"`,
        "Cache-Control": "private, no-store, max-age=0",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const kindRaw = formData.get("kind");
    const file = formData.get("file");
    if (kindRaw !== "signature" && kindRaw !== "seal") {
      return errorResponse("INVALID_KIND", "Branding asset kind must be 'signature' or 'seal'.", 400);
    }
    if (!(file instanceof File)) {
      return errorResponse("MISSING_FILE", "Please attach an image file.", 400);
    }
    const bytes = new Uint8Array(await file.arrayBuffer());
    const result = await uploadSchoolDocumentBrandingAsset({
      kind: kindRaw,
      fileName: file.name || `${kindRaw}.png`,
      mimeType: file.type || "image/png",
      bytes,
    });
    return successResponse(result, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
