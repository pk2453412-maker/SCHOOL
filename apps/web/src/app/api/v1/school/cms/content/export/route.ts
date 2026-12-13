import { NextResponse } from "next/server";
import { exportCmsInventoryCsv } from "@/server/cms/cms.service";
import { handleCmsApiError } from "@/server/cms/cms-api-helpers";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const csv = await exportCmsInventoryCsv();
    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="cms-inventory.csv"',
        "Cache-Control": "private, no-store",
      },
    });
  } catch (err) {
    return handleCmsApiError(err);
  }
}
