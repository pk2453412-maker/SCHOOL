import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { createHostel, listHostels } from "@/server/operations/hostel.service";
import { listHostelQuerySchema } from "@arclivo/operations/hostel";

export async function GET(request: NextRequest) {
  try {
    const query = listHostelQuerySchema.parse(Object.fromEntries(request.nextUrl.searchParams));
    return successResponse({ hostels: await listHostels(query) });
  } catch (error) { return handleSchoolApiError(error); }
}

export async function POST(request: NextRequest) {
  try { return successResponse({ hostel: await createHostel(await request.json()) }, 201); }
  catch (error) { return handleSchoolApiError(error); }
}
