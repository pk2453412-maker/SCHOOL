import { type NextRequest, NextResponse } from "next/server";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { downloadVerifiedGuardianIdCardOrCertPdf } from "@/server/workspace/parent-portal.service";

export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ certId: string }> },
) {
  try {
    const { certId } = await context.params;
    const studentId = request.nextUrl.searchParams.get("studentId") ?? "";
    const doc = await downloadVerifiedGuardianIdCardOrCertPdf(
      studentId,
      "CERTIFICATE",
      certId,
    );
    return new NextResponse(new Uint8Array(doc.buffer), {
      headers: {
        "Content-Type": doc.mimeType,
        "Content-Disposition": `inline; filename="${doc.filename.replace(/["\\]/g, "_")}"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
