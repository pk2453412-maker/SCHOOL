import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { getTeacherAssignedClassesOverview } from "@/server/workspace/teacher-portal.service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const sp = request.nextUrl.searchParams;
    const parseOptNum = (key: string) => {
      const v = sp.get(key);
      return v != null && v !== "" ? Number(v) : undefined;
    };
    const sortParam = sp.get("sort");
    return successResponse(
      await getTeacherAssignedClassesOverview({
        classId: sp.get("classId"),
        sectionId: sp.get("sectionId"),
        branchId: sp.get("branchId"),
        subjectId: sp.get("subjectId"),
        q: sp.get("q"),
        sort: sortParam ? (sortParam as "roll" | "name") : undefined,
        page: parseOptNum("page"),
        pageSize: parseOptNum("pageSize"),
        includeStudents:
          sp.get("includeStudents") === "false"
            ? false
            : sp.get("includeStudents") === "true"
              ? true
              : undefined,
      }),
    );
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
