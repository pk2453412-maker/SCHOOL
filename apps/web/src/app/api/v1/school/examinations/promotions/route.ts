import { NextRequest } from "next/server";
import { z } from "zod";
import { successResponse } from "@/server/api-response";
import { listSupplementaryAndPromotionsOverview } from "@/server/examinations/examinations-queries.service";
import { generateAndExecutePromotions } from "@/server/examinations/marks-results.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

const promoSchema = z.object({
  examinationId: z.string().uuid(),
  isFinalGraduatingGrade: z.boolean().default(false),
  executePayload: z.unknown().optional(),
});

export async function GET() {
  try {
    const data = await listSupplementaryAndPromotionsOverview();
    return successResponse({ promotions: data.promotions, sessions: data.sessions });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = promoSchema.parse(await req.json());
    const result = await generateAndExecutePromotions(body);
    return successResponse({ recommendations: result }, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
