import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import {
  parseSalesJsonBody,
  requirePlatformSalesActor,
  respondSalesApiError,
} from "@/server/marketing/sales-api-handler";
import {
  createSalesOnboarding,
  listSalesOnboardings,
} from "@/server/marketing/sales-workspace.service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const { actor, unauthorizedResponse } = await requirePlatformSalesActor();
  if (!actor) return unauthorizedResponse;

  try {
    const sp = request.nextUrl.searchParams;
    const data = await listSalesOnboardings(actor, {
      q: sp.get("q") ?? undefined,
      stage: sp.get("stage") ?? undefined,
    });
    return successResponse(data);
  } catch (err) {
    return respondSalesApiError(err, "SALES_ONBOARDING_FAILED", "Failed to load onboarding records.");
  }
}

export async function POST(request: NextRequest) {
  const { actor, unauthorizedResponse } = await requirePlatformSalesActor();
  if (!actor) return unauthorizedResponse;

  const parsed = await parseSalesJsonBody(request);
  if (!parsed.ok) return parsed.response;

  try {
    const created = await createSalesOnboarding(actor, parsed.data);
    return successResponse(created, 201);
  } catch (err) {
    return respondSalesApiError(
      err,
      "SALES_ONBOARDING_CREATE_FAILED",
      "Failed to initiate school onboarding.",
    );
  }
}
