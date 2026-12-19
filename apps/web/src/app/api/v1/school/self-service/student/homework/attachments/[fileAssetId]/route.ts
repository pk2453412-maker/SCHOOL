import { NextRequest, NextResponse } from "next/server";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { readOwnStudentBinaryAsset } from "@/server/workspace/student-portal.service";

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ fileAssetId: string }> },
) {
  try {
    const { fileAssetId } = await context.params;
    const asset = await readOwnStudentBinaryAsset("ASSIGNMENT_FILE", fileAssetId);
    return new NextResponse(new Uint8Array(asset.buffer), {
      status: 200,
      headers: {
        "Content-Type": asset.mimeType,
        "Content-Disposition": `inline; filename="${asset.filename}"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
