import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import {
  createTransportStopExtended,
  listTransportStopsExtended,
} from "@/server/operations/transport-extended.service";

export async function GET() {
  try {
    return successResponse({ stops: await listTransportStopsExtended() });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    return successResponse({ stop: await createTransportStopExtended(await request.json()) }, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
