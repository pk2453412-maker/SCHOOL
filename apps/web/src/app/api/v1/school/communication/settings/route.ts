import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import {
  listChannelSettingsAndProviders,
  upsertChannelSettings,
} from "@/server/communication/provider-adapters.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return successResponse(await listChannelSettingsAndProviders());
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json();
    return successResponse(await upsertChannelSettings(body));
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
