import { z } from "zod";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import {
  bookParentTeacherMeeting,
  getParentTeacherMeetingOverview,
} from "@/server/workspace/parent-meetings.service";

const bookingSchema = z
  .object({
    studentId: z.string().uuid(),
    slotId: z.string().uuid(),
  })
  .strict();

export async function GET() {
  try {
    return successResponse(await getParentTeacherMeetingOverview());
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const input = bookingSchema.parse(await request.json());
    return successResponse(await bookParentTeacherMeeting(input), 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
