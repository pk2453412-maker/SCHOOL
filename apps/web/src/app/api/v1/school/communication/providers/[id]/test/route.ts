import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import {
  runProviderHealthCheck,
  sendTestProviderMessage,
} from "@/server/communication/provider-adapters.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export const dynamic = "force-dynamic";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const body = await request.json().catch(() => ({}));
    if (body && typeof body === "object" && "confirmExplicitTestSend" in body) {
      return successResponse(
        await sendTestProviderMessage({
          ...(body as Record<string, unknown>),
          providerAccountId: id,
        }),
      );
    }
    return successResponse(await runProviderHealthCheck(id));
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
