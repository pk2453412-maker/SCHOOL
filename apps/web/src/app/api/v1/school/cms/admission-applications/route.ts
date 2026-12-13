import { NextResponse } from "next/server";
import { exportAdmissionApplicationsCsv, listAdmissionApplications } from "@/server/cms/admissions-intake.service";
import { handleCmsApiError } from "@/server/cms/cms-api-helpers";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const format = new URL(request.url).searchParams.get("format");
    if (format === "csv") {
      const csv = await exportAdmissionApplicationsCsv();
      return new NextResponse(csv, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": 'attachment; filename="admission-applications.csv"',
          "Cache-Control": "private, no-store",
        },
      });
    }
    return NextResponse.json({ data: await listAdmissionApplications() });
  } catch (err) {
    return handleCmsApiError(err);
  }
}
