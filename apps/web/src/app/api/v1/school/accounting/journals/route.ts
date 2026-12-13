import { NextRequest } from "next/server";
import { manualJournalCreateSchema } from "@arclivo/finance/schemas";
import { successResponse } from "@/server/api-response";
import { createManualJournalDraft, listAccountingJournals } from "@/server/finance/accounting.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const data = await listAccountingJournals({
      status: sp.get("status") ?? undefined,
      page: sp.get("page") ? Number(sp.get("page")) : undefined,
      pageSize: sp.get("pageSize") ? Number(sp.get("pageSize")) : undefined,
    });
    return successResponse(data);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const parsed = manualJournalCreateSchema.parse(await req.json());
    const journal = await createManualJournalDraft(parsed);
    return successResponse({ journal }, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
