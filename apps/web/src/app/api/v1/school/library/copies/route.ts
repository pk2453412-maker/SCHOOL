import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { addLibraryBookCopy, listLibraryCopies } from "@/server/library/library.service";
import { listLibraryCopiesQuerySchema } from "@arclivo/library/schemas";

export async function GET(request: NextRequest) {
  try {
    const query = listLibraryCopiesQuerySchema.parse(
      Object.fromEntries(request.nextUrl.searchParams),
    );
    const copies = await listLibraryCopies(query);
    return successResponse({ copies });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    return successResponse({ copy: await addLibraryBookCopy(await request.json()) }, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
