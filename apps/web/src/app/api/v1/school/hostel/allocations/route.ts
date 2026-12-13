import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { allocateHostelBed, listHostelAllocations } from "@/server/operations/hostel.service";
import { listHostelQuerySchema } from "@arclivo/operations/hostel";

export async function GET(request: NextRequest) {
  try {
    const query = listHostelQuerySchema.parse(Object.fromEntries(request.nextUrl.searchParams));
    return successResponse({ allocations: await listHostelAllocations(query) });
  } catch (error) { return handleSchoolApiError(error); }
}

export async function POST(request: NextRequest) {
  try { return successResponse({ allocation: await allocateHostelBed(await request.json()) }, 201); }
  catch (error) { return handleSchoolApiError(error); }
}
