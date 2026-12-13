import { type NextRequest } from "next/server";
import { z } from "zod";
import { successResponse } from "@/server/api-response";
import {
  approveOrCancelCampaign,
  dispatchCampaignNow,
} from "@/server/communication/campaigns-dispatch.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export const dynamic = "force-dynamic";

const campaignActionSchema = z.object({
  action: z.enum(["APPROVE", "REJECT", "CANCEL", "DISPATCH"]),
  reason: z.string().trim().max(300).optional(),
});

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const body = campaignActionSchema.parse(await request.json());
    if (body.action === "DISPATCH") {
      return successResponse(await dispatchCampaignNow(id));
    }
    const decision =
      body.action === "APPROVE"
        ? "APPROVED"
        : body.action === "REJECT"
          ? "REJECTED"
          : "CANCELLED";
    return successResponse(await approveOrCancelCampaign(id, decision, body.reason));
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
