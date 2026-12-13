import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { connectWhatsAppAccount } from "@/server/communication/provider-adapters.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    return successResponse(await connectWhatsAppAccount(body), 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
