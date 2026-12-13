import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { listSchoolGuardians } from "@/server/students/guardian-account.service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const sp = new URL(request.url).searchParams;
    const data = await listSchoolGuardians({
      search: sp.get("search") || undefined,
      page: Number(sp.get("page") ?? 0),
      pageSize: Number(sp.get("pageSize") ?? 25),
    });
    return successResponse(data);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
