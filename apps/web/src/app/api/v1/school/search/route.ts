import { z } from "zod";
import { type NextRequest } from "next/server";
import { errorResponse, successResponse } from "@/server/api-response";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { executeGlobalErpSearch } from "@/server/search/search.service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const actor = await getVerifiedSchoolActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Authentication required.", 401);
  try {
    const { searchParams } = new URL(request.url);
    const result = await executeGlobalErpSearch({
      actor,
      guardianStudentId: z
        .uuid()
        .optional()
        .parse(searchParams.get("studentId") ?? undefined),
      query: searchParams.get("q") ?? "",
      category: searchParams.get("category"),
      limitPerGroup: searchParams.get("limit") ? Number(searchParams.get("limit")) : undefined,
    });
    return successResponse(result);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
