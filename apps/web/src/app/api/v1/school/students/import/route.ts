import { type NextRequest, NextResponse } from "next/server";
import { generateSampleImportCsv, generateSampleImportXlsx } from "@arclivo/students/imports";
import { errorResponse, successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { previewStudentImportUpload } from "@/server/students/student-import-export-reports.service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const format = new URL(request.url).searchParams.get("template") ?? "csv";
  if (format === "xlsx") {
    const buf = generateSampleImportXlsx();
    return new NextResponse(new Uint8Array(buf), {
      status: 200,
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": 'attachment; filename="arclivo-student-import-template.xlsx"',
      },
    });
  }
  const csv = generateSampleImportCsv();
  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="arclivo-student-import-template.csv"',
    },
  });
}

export async function POST(request: NextRequest) {
  try {
    const contentType = request.headers.get("content-type") ?? "";
    if (contentType.includes("multipart/form-data")) {
      const form = await request.formData();
      const file = form.get("file");
      if (!file || typeof file === "string") {
        return errorResponse("FILE_REQUIRED", "CSV or XLSX file upload is required.", 400);
      }
      const bytes = new Uint8Array(await file.arrayBuffer());
      const fileType = file.name.toLowerCase().endsWith(".xlsx") ? "XLSX" : "CSV";
      const mappingRaw = form.get("columnMapping");
      const columnMapping =
        typeof mappingRaw === "string" && mappingRaw.trim()
          ? (JSON.parse(mappingRaw) as Record<string, string>)
          : undefined;
      const preview = await previewStudentImportUpload({
        fileName: file.name,
        fileType,
        fileBytes: bytes,
        defaultBranchId: form.get("branchId") ? String(form.get("branchId")) : null,
        defaultAcademicSessionId: form.get("academicSessionId") ? String(form.get("academicSessionId")) : null,
        columnMapping,
      });
      return successResponse(preview, 201);
    }

    const body = (await request.json()) as {
      fileName?: string;
      fileType?: "CSV" | "XLSX";
      contentBase64?: string;
      csvText?: string;
      defaultBranchId?: string | null;
      defaultAcademicSessionId?: string | null;
      columnMapping?: Record<string, string>;
    };
    const fileBytes = body.contentBase64
      ? new Uint8Array(Buffer.from(body.contentBase64, "base64"))
      : new Uint8Array(Buffer.from(body.csvText ?? "", "utf8"));
    const preview = await previewStudentImportUpload({
      fileName: body.fileName ?? "students.csv",
      fileType: body.fileType ?? "CSV",
      fileBytes,
      defaultBranchId: body.defaultBranchId,
      defaultAcademicSessionId: body.defaultAcademicSessionId,
      columnMapping: body.columnMapping,
    });
    return successResponse(preview, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
