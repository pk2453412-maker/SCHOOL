import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { createHostelRoom, listHostelRooms } from "@/server/operations/hostel.service";

export async function GET(request: NextRequest) {
  try { return successResponse({ rooms: await listHostelRooms({ hostelId: request.nextUrl.searchParams.get("hostelId") ?? undefined }) }); }
  catch (error) { return handleSchoolApiError(error); }
}

export async function POST(request: NextRequest) {
  try { return successResponse({ room: await createHostelRoom(await request.json()) }, 201); }
  catch (error) { return handleSchoolApiError(error); }
}
