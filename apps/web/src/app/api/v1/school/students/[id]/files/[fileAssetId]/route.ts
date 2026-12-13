import { type NextRequest, NextResponse } from "next/server";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { readPrivateStudentFileAsset } from "@/server/students/student-docs-cards-certs.service";

export const dynamic = "force-dynamic";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string; fileAssetId: string }> },
) {
  try {
    const { id, fileAssetId } = await context.params;
    const asset = await readPrivateStudentFileAsset(id, fileAssetId);
    return new NextResponse(new Uint8Array(asset.buffer), {
      status: 200,
      headers: {
        "Content-Type": asset.mimeType,
        "Content-Disposition": `inline; filename="${asset.fileName.replace(/"/g, "")}"`,
        "Cache-Control": "private, no-store, max-age=0",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
