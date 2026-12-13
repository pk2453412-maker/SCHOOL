import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { listLibraryLoans } from "@/server/library/library.service";
import { listLibraryLoansQuerySchema } from "@arclivo/library/schemas";

export async function GET(request: NextRequest) {
  try {
    const query = listLibraryLoansQuerySchema.parse(
      Object.fromEntries(request.nextUrl.searchParams),
    );
    const loans = await listLibraryLoans(query);
    return successResponse({ loans });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
