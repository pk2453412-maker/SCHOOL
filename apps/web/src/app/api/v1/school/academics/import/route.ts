import { NextResponse, type NextRequest } from "next/server";
import { buildAcademicImportTemplateFile, type AcademicImportScope } from "@arclivo/academics/imports";
import { successResponse } from "@/server/api-response";
import { stageAcademicImport } from "@/server/academics/academics-faculty-calendar.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const sp = new URL(request.url).searchParams;
  const scope = (sp.get("scope") ?? "SUBJECTS") as AcademicImportScope;
  const format = sp.get("format") === "xlsx" ? "xlsx" : "csv";
  const buffer = buildAcademicImportTemplateFile(scope, format);
  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type":
        format === "xlsx"
          ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          : "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="academic-${scope.toLowerCase()}-template.${format}"`,
    },
  });
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      scope: AcademicImportScope;
      fileName: string;
      fileType: "csv" | "xlsx";
      contentBase64: string;
      branchId?: string;
      academicSessionId?: string;
    };
    const res = await stageAcademicImport({
      scope: body.scope,
      fileName: body.fileName,
      fileType: body.fileType,
      contentBytes: Buffer.from(body.contentBase64, "base64"),
      branchId: body.branchId,
      academicSessionId: body.academicSessionId,
    });
    return successResponse(res, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
