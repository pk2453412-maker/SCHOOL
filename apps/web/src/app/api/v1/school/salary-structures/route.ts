import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { createSalaryStructure, listSalaryStructures } from "@/server/hrms/hrms-lifecycle-comp.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const data = await listSalaryStructures();
    return successResponse(data);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const created = await createSalaryStructure(body);
    return successResponse(created, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
