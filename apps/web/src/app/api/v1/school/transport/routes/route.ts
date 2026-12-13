import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { createTransportRoute, listTransportRoutes } from "@/server/operations/transport.service";
import { listTransportRoutesQuerySchema } from "@arclivo/operations/transport";

export async function GET(request: NextRequest) {
  try {
    const query = listTransportRoutesQuerySchema.parse(Object.fromEntries(request.nextUrl.searchParams));
    return successResponse({ routes: await listTransportRoutes(query) });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    return successResponse({ route: await createTransportRoute(await request.json()) }, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
