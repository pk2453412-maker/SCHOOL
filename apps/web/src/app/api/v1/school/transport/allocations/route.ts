import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { allocateTransportStudent, listTransportAllocations } from "@/server/operations/transport.service";
import { listTransportAllocationsQuerySchema } from "@arclivo/operations/transport";

export async function GET(request: NextRequest) {
  try {
    const query = listTransportAllocationsQuerySchema.parse(Object.fromEntries(request.nextUrl.searchParams));
    return successResponse({ allocations: await listTransportAllocations(query) });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    return successResponse({ allocation: await allocateTransportStudent(await request.json()) }, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
