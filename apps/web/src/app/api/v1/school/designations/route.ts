import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { createOrUpdateDesignation, listHrmsMetadata } from "@/server/hrms/hrms-org.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const meta = await listHrmsMetadata();
    return successResponse({ designations: meta.designations });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const created = await createOrUpdateDesignation(body);
    return successResponse(created, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = (await request.json()) as { id: string; [key: string]: unknown };
    const { id, ...rest } = body;
    const updated = await createOrUpdateDesignation(rest, id);
    return successResponse(updated);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
