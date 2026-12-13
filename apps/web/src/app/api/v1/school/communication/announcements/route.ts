import { type NextRequest } from "next/server";
import { z } from "zod";
import { successResponse } from "@/server/api-response";
import {
  acknowledgeAnnouncement,
  createOrPublishAnnouncement,
  listSchoolAnnouncements,
} from "@/server/communication/inbox-announcements.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return successResponse(await listSchoolAnnouncements());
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
    const { announcementId } = z.object({ announcementId: z.uuid() }).parse(await request.json());
    return successResponse(await acknowledgeAnnouncement(announcementId));
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
