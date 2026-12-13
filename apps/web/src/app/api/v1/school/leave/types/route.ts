import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import {
  createLeaveType,
  listLeaveTypes,
  seedDefaultLeaveTypes,
} from "@/server/attendance/leave.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function GET() {
  try {
    const items = await listLeaveTypes();
    return successResponse({ items });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { mode?: string };
    if (body?.mode === "SEED_DEFAULTS") {
      const seeded = await seedDefaultLeaveTypes();
      return successResponse(seeded, 201);
    }
    const item = await createLeaveType(body);
    return successResponse({ item }, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
