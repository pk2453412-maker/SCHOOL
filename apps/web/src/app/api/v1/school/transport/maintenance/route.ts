import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import {
  createMaintenanceRecord,
  listMaintenanceRecords,
} from "@/server/operations/transport-ops-extended.service";

export async function GET(request: NextRequest) {
  try {
    const vehicleId = request.nextUrl.searchParams.get("vehicleId") ?? undefined;
    return successResponse({ maintenanceRecords: await listMaintenanceRecords(vehicleId) });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    return successResponse({ maintenanceRecord: await createMaintenanceRecord(await request.json()) }, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
