import { type NextRequest } from "next/server";
import { z } from "zod";
import { successResponse } from "@/server/api-response";
import {
  acknowledgeAnnouncement,
  createOrPublishAnnouncement,
  listSchoolAnnouncements,
  guardianNoticeFeed,
} from "@/server/communication/inbox-announcements.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const child = z
      .uuid()
      .optional()
      .parse(request.nextUrl.searchParams.get("studentId") ?? undefined);
    if (!child) return successResponse(await listSchoolAnnouncements());
    const response = successResponse(await guardianNoticeFeed(child));
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    return successResponse(await createOrPublishAnnouncement(body), 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const { announcementId, studentId } = z
      .object({ announcementId: z.uuid(), studentId: z.uuid().optional() })
      .parse(await request.json());
    return successResponse(await acknowledgeAnnouncement(announcementId, studentId));
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
