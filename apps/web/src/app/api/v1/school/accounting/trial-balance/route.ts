import { NextRequest, NextResponse } from "next/server";
import { successResponse } from "@/server/api-response";
import {
  exportTrialBalanceFile,
  getTrialBalanceAndStatements,
} from "@/server/finance/accounting.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const format = sp.get("export")?.toUpperCase();
    if (format === "CSV" || format === "XLSX" || format === "PDF") {
      const exported = await exportTrialBalanceFile(format);
      const buf = Buffer.from(exported.base64, "base64");
      return new NextResponse(buf, {
        status: 200,
        headers: {
          "Content-Type": exported.mimeType,
          "Content-Disposition": `attachment; filename="${exported.fileName}"`,
          "Cache-Control": "private, no-store",
        },
      });
    }
    const data = await getTrialBalanceAndStatements({
      financialYearId: sp.get("financialYearId") ?? undefined,
      branchId: sp.get("branchId"),
    });
    return successResponse(data);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
