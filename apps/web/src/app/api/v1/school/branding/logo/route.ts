import { NextResponse, type NextRequest } from "next/server";
import { errorResponse } from "@/server/api-response";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import { getSchoolBrandingLogoFile } from "@/server/school/school-erp.service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const actor = await getVerifiedSchoolActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Authentication required.", 401);

  const assetId = new URL(request.url).searchParams.get("assetId");
  if (!assetId) return errorResponse("INVALID_INPUT", "Missing assetId.", 400);

  const file = await getSchoolBrandingLogoFile(actor, assetId);
  if (!file) return errorResponse("NOT_FOUND", "Branding asset unavailable.", 404);

  return new NextResponse(new Uint8Array(file.buffer), {
    status: 200,
    headers: {
      "Content-Type": file.mimeType,
      "Cache-Control": "private, max-age=300",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
