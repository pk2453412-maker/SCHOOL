import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import {
  listTransportCommunications,
  sendTransportCommunication,
} from "@/server/operations/transport-ops-extended.service";

export async function GET() {
  try {
    return successResponse({ communications: await listTransportCommunications() });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    return successResponse(await sendTransportCommunication(await request.json()), 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
