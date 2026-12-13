import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { createHostelGatePass, listHostelGatePasses } from "@/server/operations/hostel.service";
import { listHostelGatePassQuerySchema } from "@arclivo/operations/hostel";

export async function GET(request: NextRequest) {
  try { const query = listHostelGatePassQuerySchema.parse(Object.fromEntries(request.nextUrl.searchParams)); return successResponse({ passes: await listHostelGatePasses(query) }); }
  catch (error) { return handleSchoolApiError(error); }
}

export async function POST(request: Request) {
  try { return successResponse({ pass: await createHostelGatePass(await request.json()) }, 201); }
  catch (error) { return handleSchoolApiError(error); }
}
