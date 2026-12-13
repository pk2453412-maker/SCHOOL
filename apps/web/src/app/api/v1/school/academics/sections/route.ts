import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { createClassSection, listClassSections } from "@/server/academics/academics-structure.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const sp = new URL(request.url).searchParams;
    return successResponse(
      await listClassSections({
        branchId: sp.get("branchId") || undefined,
        academicSessionId: sp.get("academicSessionId") || undefined,
        academicClassId: sp.get("academicClassId") || undefined,
      }),
    );
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    return successResponse(await createClassSection(await request.json()), 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
