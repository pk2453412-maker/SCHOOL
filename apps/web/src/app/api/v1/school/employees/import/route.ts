import { NextResponse, type NextRequest } from "next/server";
import { generateSampleEmployeeImportCsv, generateSampleEmployeeImportXlsx } from "@arclivo/hrms";
import { errorResponse, successResponse } from "@/server/api-response";
import { createEmployeeImportBatch } from "@/server/hrms/hrms-org.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const format = new URL(request.url).searchParams.get("format")?.toLowerCase();
  if (format === "xlsx") {
    const buf = generateSampleEmployeeImportXlsx();
    return new NextResponse(new Uint8Array(buf), {
      status: 200,
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": 'attachment; filename="employee-import-template.xlsx"',
      },
    });
  }
  const csv = generateSampleEmployeeImportCsv();
  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="employee-import-template.csv"',
    },
  });
}

export async function POST(request: NextRequest) {
  try {
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) {
      return errorResponse("FILE_REQUIRED", "CSV or XLSX spreadsheet file is required.", 400);
    }
    const branchId = form.get("branchId") ? String(form.get("branchId")) : null;
    const buffer = Buffer.from(await file.arrayBuffer());
    const result = await createEmployeeImportBatch({ fileName: file.name, buffer, branchId });
    return successResponse(result, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
