import { NextRequest, NextResponse } from "next/server";
import { getReceiptAndDownloadPdf } from "@/server/finance/fees.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const layout =
      req.nextUrl.searchParams.get("layout") === "COMPACT_80MM" ? "COMPACT_80MM" : "A4";
    const result = await getReceiptAndDownloadPdf(id, layout);
    const pdf = Buffer.from(result.base64, "base64");
    return new NextResponse(pdf, {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${result.receiptNumber}.pdf"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
