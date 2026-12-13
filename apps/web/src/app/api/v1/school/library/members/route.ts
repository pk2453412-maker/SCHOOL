import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { listLibraryMembers, registerLibraryMember } from "@/server/library/library.service";
import { listLibraryMembersQuerySchema } from "@arclivo/library/schemas";

export async function GET(request: NextRequest) {
  try {
    const query = listLibraryMembersQuerySchema.parse(
      Object.fromEntries(request.nextUrl.searchParams),
    );
    return successResponse({ members: await listLibraryMembers(query) });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    return successResponse({ member: await registerLibraryMember(await request.json()) }, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
