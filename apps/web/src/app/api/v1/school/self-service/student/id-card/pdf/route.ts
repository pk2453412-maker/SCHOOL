import { NextResponse } from "next/server";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { downloadOwnStudentIdCardOrCertPdf } from "@/server/workspace/student-portal.service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const file = await downloadOwnStudentIdCardOrCertPdf("ID_CARD");
    return new NextResponse(new Uint8Array(file.buffer), {
      status: 200,
      headers: {
        "Content-Type": file.mimeType,
        "Content-Disposition": `inline; filename="${file.filename}"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
