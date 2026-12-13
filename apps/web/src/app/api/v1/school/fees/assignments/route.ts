import { NextRequest } from "next/server";
import { feeAssignmentCreateSchema } from "@arclivo/finance/schemas";
import { successResponse } from "@/server/api-response";
import { assignFeeStructureToStudents } from "@/server/finance/fees.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function POST(req: NextRequest) {
  try {
    const body = feeAssignmentCreateSchema.parse(await req.json());
    const result = await assignFeeStructureToStudents(body);
    return successResponse(result, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
