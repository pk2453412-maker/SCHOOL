import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { listLibraryReservations, reserveLibraryBook } from "@/server/library/library.service";
import { listLibraryReservationsQuerySchema } from "@arclivo/library/schemas";

export async function GET(request: NextRequest) {
  try {
    const query = listLibraryReservationsQuerySchema.parse(
      Object.fromEntries(request.nextUrl.searchParams),
    );
    return successResponse({ reservations: await listLibraryReservations(query) });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    return successResponse({ reservation: await reserveLibraryBook(await request.json()) }, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
