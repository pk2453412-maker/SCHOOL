import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { createLibraryBook, listLibraryBooks } from "@/server/library/library.service";
import { listLibraryBooksQuerySchema } from "@arclivo/library/schemas";

export async function GET(request: NextRequest) {
  try {
    const query = listLibraryBooksQuerySchema.parse(
      Object.fromEntries(request.nextUrl.searchParams),
    );
    const books = await listLibraryBooks(query);
    return successResponse({ books });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    return successResponse({ edition: await createLibraryBook(await request.json()) }, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
