import { NextRequest, NextResponse } from "next/server";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { generateLibraryBarcodeBatchPdf } from "@/server/library/library-phase2.service";

export async function POST(request: NextRequest) {
  try {
    const { pdf, count } = await generateLibraryBarcodeBatchPdf(await request.json());
    return new NextResponse(new Uint8Array(pdf), {
      status: 200,
      headers: {
        "content-type": "application/pdf",
        "content-disposition": `attachment; filename="library-barcodes-${count}.pdf"`,
        "cache-control": "no-store",
      },
    });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
