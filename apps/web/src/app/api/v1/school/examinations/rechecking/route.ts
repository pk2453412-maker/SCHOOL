import { NextRequest } from "next/server";
import { z } from "zod";
import { successResponse } from "@/server/api-response";
import { listMarksSubmissionsAndCorrections } from "@/server/examinations/examinations-queries.service";
import {
  createRecheckingApplication,
  decideRecheckingApplication,
} from "@/server/examinations/marks-results.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

const patchBody = z.object({
  applicationId: z.string().uuid(),
  status: z.enum(["UNDER_REVIEW", "REVIEW_COMPLETED", "NO_CHANGE", "CORRECTION_APPROVED", "CLOSED"]),
  revisedMarks: z.number().min(0).max(2000).optional().nullable(),
  reviewNotes: z.string().trim().max(500).optional(),
});

export async function GET() {
  try {
    const data = await listMarksSubmissionsAndCorrections();
    return successResponse({ recheckings: data.recheckings });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const application = await createRecheckingApplication(await req.json());
    return successResponse({ application }, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const parsed = patchBody.parse(await req.json());
    const application = await decideRecheckingApplication(parsed.applicationId, parsed);
    return successResponse({ application });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
