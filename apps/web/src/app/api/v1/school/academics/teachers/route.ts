import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import {
  assignClassTeacher,
  enrollStudentSubjects,
  listTeacherAssignments,
  upsertTeacherAvailability,
  upsertTeacherAssignment,
  upsertTeacherQualification,
} from "@/server/academics/academics-faculty-calendar.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const sp = new URL(request.url).searchParams;
    return successResponse(
      await listTeacherAssignments({
        branchId: sp.get("branchId") || undefined,
        academicSessionId: sp.get("academicSessionId") || undefined,
        employeeId: sp.get("employeeId") || undefined,
      }),
    );
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      kind?: "QUALIFICATION" | "CLASS_TEACHER" | "AVAILABILITY" | "STUDENT_SUBJECTS" | "ASSIGNMENT";
    } & Record<string, unknown>;
    if (body.kind === "QUALIFICATION") {
      const { kind: _k, ...payload } = body;
      return successResponse(await upsertTeacherQualification(payload));
    }
    if (body.kind === "CLASS_TEACHER") {
      const { kind: _k, ...payload } = body;
      return successResponse(await assignClassTeacher(payload), 201);
    }
    if (body.kind === "AVAILABILITY") {
      const { kind: _k, ...payload } = body;
      return successResponse(await upsertTeacherAvailability(payload), 201);
    }
    if (body.kind === "STUDENT_SUBJECTS") {
      const { kind: _k, ...payload } = body;
      return successResponse(await enrollStudentSubjects(payload), 201);
    }
    const { kind: _k, ...payload } = body;
    return successResponse(await upsertTeacherAssignment(payload), 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
