import { NextResponse } from "next/server";
import { downloadTimetablePublicationPdf } from "@/server/academics/academics-timetable.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, context: { params: Promise<{ publicationId: string }> }) {
  try {
    const { publicationId } = await context.params;
    const { fileName, bytes } = await downloadTimetablePublicationPdf(publicationId);
    return new NextResponse(new Uint8Array(bytes), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="${fileName.replace(/["\r\n]/g, "")}"`,
      },
    });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
