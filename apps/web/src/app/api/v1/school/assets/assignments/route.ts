import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { assignSchoolAsset, listAssetAssignments } from "@/server/operations/assets.service";
export async function GET(request: NextRequest) {
  try { return successResponse({ assignments: await listAssetAssignments({ limit: Number(request.nextUrl.searchParams.get("limit") ?? 50) }) }); }
  catch (error) { return handleSchoolApiError(error); }
}
export async function POST(request: Request) {
  try { return successResponse({ assignment: await assignSchoolAsset(await request.json()) }, 201); }
  catch (error) { return handleSchoolApiError(error); }
}
