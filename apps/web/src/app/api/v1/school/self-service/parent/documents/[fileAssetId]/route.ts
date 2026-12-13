import { type NextRequest, NextResponse } from "next/server";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { readGuardianStudentPortalDocument } from "@/server/students/student-docs-cards-certs.service";

export const dynamic = "force-dynamic";

function sanitizeDownloadFilename(filename: string) {
  const leafName = filename.replace(/\\/g, "/").split("/").pop() ?? "";
  return (
    leafName
      .normalize("NFKC")
      .replace(/[<>:"/\\|?*\u0000-\u001f\u007f]/g, "_")
      .replace(/^\.+/, "")
      .trim()
      .replace(/[. ]+$/, "") || "document"
  );
}

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ fileAssetId: string }> },
) {
  try {
    const { fileAssetId } = await context.params;
    const asset = await readGuardianStudentPortalDocument(fileAssetId);
    const fileName = sanitizeDownloadFilename(asset.fileName);
    const fallbackFileName = fileName.replace(/[^\x20-\x7e]/g, "_").replace(/["\\]/g, "_");
    const encodedFileName = encodeURIComponent(fileName).replace(
      /[!'()*]/g,
      (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`,
    );
    return new NextResponse(new Uint8Array(asset.buffer), {
      status: 200,
      headers: {
        "Content-Type": asset.mimeType,
        "Content-Disposition": `attachment; filename="${fallbackFileName}"; filename*=UTF-8''${encodedFileName}`,
        "Cache-Control": "private, no-store, max-age=0",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
