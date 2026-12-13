import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import {
  listOrSeedReportCardTemplates,
  upsertReportCardTemplate,
} from "@/server/examinations/report-cards.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function GET() {
  try {
    const templates = await listOrSeedReportCardTemplates();
    return successResponse({ templates });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const template = await upsertReportCardTemplate(await req.json());
    return successResponse({ template }, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
