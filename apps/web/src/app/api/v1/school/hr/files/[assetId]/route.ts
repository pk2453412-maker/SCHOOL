import { NextResponse, type NextRequest } from "next/server";
import { downloadPrivateEmployeePdfAsset } from "@/server/hrms/hrms-lifecycle-comp.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export const dynamic = "force-dynamic";

export async function GET(_request: NextRequest, context: { params: Promise<{ assetId: string }> }) {
  try {
    const { assetId } = await context.params;
    const asset = await downloadPrivateEmployeePdfAsset(assetId);
    return new NextResponse(new Uint8Array(asset.buffer), {
      status: 200,
      headers: {
        "Content-Type": asset.mimeType,
        "Content-Disposition": `attachment; filename="${asset.fileName.replace(/"/g, "")}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
