import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import {
  readHostelAttachments,
  uploadHostelAttachment,
} from "@/server/operations/hostel-files.service";

export async function GET(request: NextRequest) {
  try {
    const response = successResponse(
      await readHostelAttachments(Object.fromEntries(request.nextUrl.searchParams)),
    );
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    return successResponse(await uploadHostelAttachment(await request.json()), 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
