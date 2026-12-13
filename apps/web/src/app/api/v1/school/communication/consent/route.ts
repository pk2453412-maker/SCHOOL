import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import {
  addOrClearSuppression,
  listConsentsAndSuppressions,
  updateContactConsent,
} from "@/server/communication/templates-consent.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return successResponse(await listConsentsAndSuppressions());
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    if ("action" in body && (body.action === "ADD" || body.action === "CLEAR")) {
      return successResponse(await addOrClearSuppression(body));
    }
    return successResponse(await updateContactConsent(body), 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
