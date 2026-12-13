import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { listInventoryReorderRules, saveInventoryReorderRule } from "@/server/operations/inventory.service";
export async function GET(request: NextRequest) {
  try { return successResponse({ rules: await listInventoryReorderRules({ limit: Number(request.nextUrl.searchParams.get("limit") ?? 100) }) }); }
  catch (error) { return handleSchoolApiError(error); }
}
export async function POST(request: Request) {
  try { return successResponse({ rule: await saveInventoryReorderRule(await request.json()) }, 201); }
  catch (error) { return handleSchoolApiError(error); }
}
