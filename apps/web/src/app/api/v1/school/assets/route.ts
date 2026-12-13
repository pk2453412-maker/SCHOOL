import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { createSchoolAsset, listSchoolAssets } from "@/server/operations/assets.service";
export async function GET(request: NextRequest) {
  try { return successResponse({ assets: await listSchoolAssets({ status: request.nextUrl.searchParams.get("status") ?? undefined, limit: Number(request.nextUrl.searchParams.get("limit") ?? 50) }) }); }
  catch (error) { return handleSchoolApiError(error); }
}
export async function POST(request: Request) {
  try { return successResponse({ asset: await createSchoolAsset(await request.json()) }, 201); }
  catch (error) { return handleSchoolApiError(error); }
}
