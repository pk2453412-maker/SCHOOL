import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import {
  getHostelIntegrations,
  requestHostelStock,
} from "@/server/operations/hostel-integrations.service";
export async function GET(request: NextRequest) {
  try {
    return successResponse(
      await getHostelIntegrations(
        request.nextUrl.searchParams.get("hostelId") ?? "",
        request.nextUrl.searchParams.get("section") === "fees" ? "fees" : "inventory",
      ),
    );
  } catch (e) {
    return handleSchoolApiError(e);
  }
}
export async function POST(request: NextRequest) {
  try {
    return successResponse(await requestHostelStock(await request.json()), 201);
  } catch (e) {
    return handleSchoolApiError(e);
  }
}
