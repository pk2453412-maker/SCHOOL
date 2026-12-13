import { z } from "zod";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { cancelParentTeacherMeetingBooking } from "@/server/workspace/parent-meetings.service";

const cancelSchema = z
  .object({
    status: z.literal("CANCELLED_BY_PARENT"),
    reason: z.string().trim().max(300).optional(),
  })
  .strict();

export async function PATCH(request: Request, context: { params: Promise<{ bookingId: string }> }) {
  try {
    const { bookingId } = await context.params;
    const id = z.string().uuid().parse(bookingId);
    const input = cancelSchema.parse(await request.json());
    return successResponse(await cancelParentTeacherMeetingBooking(id, input.reason));
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
