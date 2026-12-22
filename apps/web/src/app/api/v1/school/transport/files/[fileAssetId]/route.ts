import { NextRequest } from "next/server";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { readPrivateTransportFile } from "@/server/operations/transport-ops-extended.service";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ fileAssetId: string }> },
) {
  try {
    const { fileAssetId } = await context.params;
    const file = await readPrivateTransportFile(fileAssetId);
    return new Response(new Uint8Array(file.buffer), {
      status: 200,
      headers: {
        "Content-Type": file.mimeType,
        "Content-Disposition": `inline; filename="${file.originalFilename}"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
