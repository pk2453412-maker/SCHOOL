import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { verifyFrontOfficeVisitorPass } from "@/server/operations/front-office.service";
import { z } from "zod";

const verifySchema = z.object({ token: z.string().trim().min(1).max(160) }).strict();

export async function POST(request: Request) {
  try {
    const body = verifySchema.parse(await request.json());
    return successResponse(await verifyFrontOfficeVisitorPass(body.token));
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
