import { type NextRequest } from "next/server";
import { z } from "zod";
import { successResponse } from "@/server/api-response";
import { unsubscribeWebPush } from "@/server/communication/provider-adapters.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const { endpoint } = z.object({ endpoint: z.url() }).parse(await request.json());
    return successResponse(await unsubscribeWebPush(endpoint));
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
