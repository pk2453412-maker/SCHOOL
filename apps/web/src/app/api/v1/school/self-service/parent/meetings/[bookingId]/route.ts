import { z } from "zod";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import {
  cancelParentTeacherMeetingBooking,
  rescheduleParentTeacherMeetingBooking,
} from "@/server/workspace/parent-meetings.service";

const patchSchema = z.union([
  z
    .object({
      status: z.literal("CANCELLED_BY_PARENT"),
      reason: z.string().trim().max(300).optional(),
    })
    .strict(),
  z
    .object({
      action: z.literal("RESCHEDULE"),
      slotId: z.string().uuid(),
    })
    .strict(),
]);

export async function PATCH(request: Request, context: { params: Promise<{ bookingId: string }> }) {
  try {
    const { bookingId } = await context.params;
    const id = z.string().uuid().parse(bookingId);
    const input = patchSchema.parse(await request.json());
    if ("action" in input) {
      return successResponse(await rescheduleParentTeacherMeetingBooking(id, input.slotId));
    }
    return successResponse(await cancelParentTeacherMeetingBooking(id, input.reason));
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
