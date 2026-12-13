import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import {
  createAcademicStream,
  createGradeLevel,
  listGradesAndStreams,
} from "@/server/academics/academics-structure.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return successResponse(await listGradesAndStreams());
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as { kind?: "STREAM" | "GRADE" } & Record<string, unknown>;
    if (body.kind === "STREAM") {
      const { kind: _k, ...payload } = body;
      return successResponse(await createAcademicStream(payload), 201);
    }
    const { kind: _k, ...payload } = body;
    return successResponse(await createGradeLevel(payload), 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
