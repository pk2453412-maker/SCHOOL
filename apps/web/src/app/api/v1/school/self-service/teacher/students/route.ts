import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { getTeacherScopedStudents } from "@/server/workspace/teacher-portal.service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const sp = request.nextUrl.searchParams;
    const parseOptNum = (key: string) => {
      const v = sp.get(key);
      return v != null && v !== "" ? Number(v) : undefined;
    };
    return successResponse(
      await getTeacherScopedStudents({
        q: sp.get("q"),
        classId: sp.get("classId"),
        sectionId: sp.get("sectionId"),
        subjectId: sp.get("subjectId"),
        branchId: sp.get("branchId"),
        page: parseOptNum("page"),
        pageSize: parseOptNum("pageSize"),
      }),
    );
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
