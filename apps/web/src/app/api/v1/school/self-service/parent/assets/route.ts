import { type NextRequest, NextResponse } from "next/server";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { readVerifiedGuardianAsset } from "@/server/workspace/parent-portal.service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const kindParam = request.nextUrl.searchParams.get("kind") ?? "PHOTO";
    const kind =
      kindParam === "SCHOOL_LOGO"
        ? "SCHOOL_LOGO"
        : kindParam === "ASSIGNMENT_FILE"
          ? "ASSIGNMENT_FILE"
          : "PHOTO";
    const studentId = request.nextUrl.searchParams.get("studentId") ?? "";
    const fileAssetId = request.nextUrl.searchParams.get("fileAssetId") ?? undefined;
    const asset = await readVerifiedGuardianAsset(kind, studentId, fileAssetId);
    return new NextResponse(new Uint8Array(asset.buffer), {
      headers: {
        "Content-Type": asset.mimeType,
        "Content-Disposition": `inline; filename="${asset.filename.replace(/["\\]/g, "_")}"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
