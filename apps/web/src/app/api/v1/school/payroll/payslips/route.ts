import { NextRequest } from "next/server";
import { z } from "zod";
import { successResponse } from "@/server/api-response";
import { generatePayslipsForRun, listAuthorizedPayslips } from "@/server/payroll/payroll.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function GET() {
  try {
    const data = await listAuthorizedPayslips();
    return successResponse(data);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

const genSchema = z.object({ runId: z.string().uuid() });

export async function POST(req: NextRequest) {
  try {
    const body = genSchema.parse(await req.json());
    const result = await generatePayslipsForRun(body.runId);
    return successResponse(result, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
