import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import {
  createSubject,
  createSubjectGroup,
  listSubjectsAndGroups,
} from "@/server/academics/academics-structure.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return successResponse(await listSubjectsAndGroups());
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as { kind?: "SUBJECT_GROUP" | "SUBJECT" } & Record<string, unknown>;
    if (body.kind === "SUBJECT_GROUP") {
      const { kind: _k, ...payload } = body;
      return successResponse(await createSubjectGroup(payload), 201);
    }
    const { kind: _k, ...payload } = body;
    return successResponse(await createSubject(payload), 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
