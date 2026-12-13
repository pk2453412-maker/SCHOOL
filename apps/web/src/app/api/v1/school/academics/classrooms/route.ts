import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import {
  createClassroom,
  createPeriodTemplate,
  createSchoolShift,
  listFacilityAndTimingConfig,
} from "@/server/academics/academics-structure.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const sp = new URL(request.url).searchParams;
    return successResponse(
      await listFacilityAndTimingConfig({
        branchId: sp.get("branchId") || undefined,
        academicSessionId: sp.get("academicSessionId") || undefined,
      }),
    );
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as { kind?: "SHIFT" | "PERIOD_TEMPLATE" | "CLASSROOM" } & Record<string, unknown>;
    if (body.kind === "SHIFT") {
      const { kind: _k, ...payload } = body;
      return successResponse(await createSchoolShift(payload), 201);
    }
    if (body.kind === "PERIOD_TEMPLATE") {
      const { kind: _k, ...payload } = body;
      return successResponse(await createPeriodTemplate(payload), 201);
    }
    const { kind: _k, ...payload } = body;
    return successResponse(await createClassroom(payload), 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
