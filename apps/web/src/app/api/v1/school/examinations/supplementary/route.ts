import { NextRequest } from "next/server";
import { z } from "zod";
import { successResponse } from "@/server/api-response";
import { listSupplementaryAndPromotionsOverview } from "@/server/examinations/examinations-queries.service";
import { evaluateSupplementaryLink } from "@/server/examinations/marks-results.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

const suppSchema = z.object({
  sourceExamId: z.string().uuid(),
  supplementaryExamId: z.string().uuid(),
  selectionPolicy: z.enum(["HIGHEST_VALID", "LATEST_ATTEMPT", "REPLACE_SUBJECT"]).default("HIGHEST_VALID"),
});

export async function GET() {
  try {
    const data = await listSupplementaryAndPromotionsOverview();
    return successResponse({ supplementaryLinks: data.supplementaryLinks });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = suppSchema.parse(await req.json());
    const result = await evaluateSupplementaryLink(body);
    return successResponse(result, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
