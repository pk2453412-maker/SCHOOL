import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import {
  listDriverLostFoundItems,
  reportDriverLostFoundItem,
} from "@/server/operations/driver-portal-extensions.service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const tripId = request.nextUrl.searchParams.get("tripId") ?? undefined;
    return successResponse(await listDriverLostFoundItems(tripId));
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    return successResponse(await reportDriverLostFoundItem(await request.json()), 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
