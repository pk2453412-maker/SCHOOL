import { NextRequest } from "next/server";
import { listVehicleDocumentsQuerySchema } from "@arclivo/operations/transport";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import {
  createTransportVehicleDocument,
  listTransportVehicleDocuments,
} from "@/server/operations/transport.service";

export async function GET(request: NextRequest) {
  try {
    const query = listVehicleDocumentsQuerySchema.parse(
      Object.fromEntries(request.nextUrl.searchParams),
    );
    return successResponse({ documents: await listTransportVehicleDocuments(query) });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    return successResponse(
      { document: await createTransportVehicleDocument(await request.json()) },
      201,
    );
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
