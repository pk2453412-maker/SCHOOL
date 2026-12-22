import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import {
  getDriverPersonalDocuments,
  submitDriverRenewalDocument,
} from "@/server/operations/driver-extended.service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return successResponse(await getDriverPersonalDocuments());
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    return successResponse(await submitDriverRenewalDocument(await request.json()), 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
