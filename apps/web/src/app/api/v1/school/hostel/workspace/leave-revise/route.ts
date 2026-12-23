import { NextRequest } from "next/server";
import { z } from "zod";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { reviseHostelLeaveRequest } from "@/server/operations/hostel.service";

const reviseSchema = z
  .object({
    requestId: z.string().uuid(),
    destination: z.string().trim().min(2).max(240),
    reason: z.string().trim().min(3).max(400),
    departureAt: z.string().datetime(),
    returnBy: z.string().datetime(),
  })
  .strict();

export async function POST(request: NextRequest) {
  try {
    const body = reviseSchema.parse(await request.json());
    return successResponse(await reviseHostelLeaveRequest(body.requestId, body));
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
