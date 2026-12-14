import { type NextRequest } from "next/server";
import { z } from "zod";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { errorResponse, successResponse } from "@/server/api-response";
import {
  MarketingCmsError,
  transitionMarketingArticleStatus,
} from "@/server/marketing/marketing-cms.service";
import { marketingContentStatuses } from "@/server/marketing/marketing-schemas";

export const dynamic = "force-dynamic";

const transitionBodySchema = z.object({
  status: z.enum(marketingContentStatuses),
}).strict();

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ articleId: string }> },
) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Platform authentication required.", 401);

  try {
    const { articleId } = await context.params;
    const raw: unknown = await request.json();
    const parsed = transitionBodySchema.safeParse(raw);
    if (!parsed.success) {
      return errorResponse("INVALID_INPUT", "Invalid article state transition.", 400);
    }
    const updated = await transitionMarketingArticleStatus(actor, articleId, parsed.data.status);
    return successResponse(updated);
  } catch (err) {
    if (err instanceof MarketingCmsError) return errorResponse(err.code, err.message, err.status);
    return errorResponse("CMS_TRANSITION_FAILED", "Failed to transition article state.", 400);
  }
}
