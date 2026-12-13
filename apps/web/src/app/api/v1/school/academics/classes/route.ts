import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { createAcademicClass, listAcademicClasses } from "@/server/academics/academics-structure.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const sp = new URL(request.url).searchParams;
    return successResponse(
      await listAcademicClasses({
        branchId: sp.get("branchId") || undefined,
        academicSessionId: sp.get("academicSessionId") || undefined,
        search: sp.get("search") || undefined,
        status: sp.get("status") || undefined,
      }),
    );
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    return successResponse(await createAcademicClass(body), 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
