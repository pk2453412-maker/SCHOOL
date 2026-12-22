import { NextRequest } from "next/server";
import { listVehicleDocumentsQuerySchema } from "@arclivo/operations/transport";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import {
  createTransportVehicleDocument,
  listTransportVehicleDocuments,
} from "@/server/operations/transport.service";
import {
  createTransportDocumentExtended,
  listTransportDocumentsWithExpiry,
} from "@/server/operations/transport-extended.service";

export async function GET(request: NextRequest) {
  try {
    if (request.nextUrl.searchParams.get("withExpiry") === "true") {
      const vehicleId = request.nextUrl.searchParams.get("vehicleId") ?? undefined;
      return successResponse({ documents: await listTransportDocumentsWithExpiry(vehicleId) });
    }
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
    const body = await request.json();
    const useExtended =
      body &&
      typeof body === "object" &&
      ("issuingAuthority" in body || "supersedesDocumentId" in body || "remarks" in body || "reminderDays" in body);
    return successResponse(
      {
        document: useExtended
          ? await createTransportDocumentExtended(body)
          : await createTransportVehicleDocument(body),
      },
      201,
    );
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
