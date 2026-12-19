import { NextResponse } from "next/server";
import { downloadVerifiedGuardianReportCardPdf } from "@/server/examinations/report-cards.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const pdf = await downloadVerifiedGuardianReportCardPdf(id);
    return new NextResponse(new Uint8Array(pdf.buffer), {
      headers: {
        "Content-Type": pdf.mimeType,
        "Content-Disposition": "inline; filename=report-card.pdf",
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
