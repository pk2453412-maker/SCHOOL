import type { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { parseSalesJsonBody, requirePlatformSalesActor, respondSalesApiError } from "@/server/marketing/sales-api-handler";
import { createPartnerBonusProgram, listAdminPartnerBonusPrograms } from "@/server/billing/partner-financial.service";

export const dynamic = "force-dynamic";

export async function GET() {
  const { actor, unauthorizedResponse } = await requirePlatformSalesActor();
  if (!actor) return unauthorizedResponse;
  try { return successResponse(await listAdminPartnerBonusPrograms(actor)); }
  catch (error) { return respondSalesApiError(error, "ADMIN_BONUS_PROGRAMS_FAILED", "Could not load bonus programs."); }
}

export async function POST(request: NextRequest) {
  const { actor, unauthorizedResponse } = await requirePlatformSalesActor();
  if (!actor) return unauthorizedResponse;
  const parsed = await parseSalesJsonBody(request);
  if (!parsed.ok) return parsed.response;
  try { return successResponse(await createPartnerBonusProgram(actor, parsed.data), 201); }
  catch (error) { return respondSalesApiError(error, "ADMIN_BONUS_PROGRAM_CREATE_FAILED", "Could not create this bonus program."); }
}
