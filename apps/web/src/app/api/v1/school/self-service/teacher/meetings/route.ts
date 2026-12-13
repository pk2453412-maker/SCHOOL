import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getTeacherMeetingInbox, updateTeacherMeetingBooking } from "@/server/workspace/teacher-meetings.service";

const updateSchema = z.object({
  bookingId: z.string().uuid(),
  status: z.enum(["CONFIRMED", "CANCELLED_BY_TEACHER", "COMPLETED", "NO_SHOW"]),
  notes: z.string().trim().max(1000).optional(),
}).strict();
function errorResponse(error: unknown) {
  const status = typeof error === "object" && error !== null && "status" in error && typeof error.status === "number" ? error.status : 500;
  const message = error instanceof Error ? error.message : "Meeting request failed.";
  const code = typeof error === "object" && error !== null && "code" in error && typeof error.code === "string" ? error.code : "MEETING_REQUEST_ERROR";
  return NextResponse.json({ data: null, error: { code, message } }, { status });
}
export async function GET() {
  try { return NextResponse.json({ data: await getTeacherMeetingInbox(), error: null }); }
  catch (error) { return errorResponse(error); }
}
export async function PATCH(request: NextRequest) {
  try {
    const input = updateSchema.parse(await request.json());
    return NextResponse.json({ data: await updateTeacherMeetingBooking(input.bookingId, { status: input.status, notes: input.notes }), error: null });
  } catch (error) {
    if (error instanceof z.ZodError) return NextResponse.json({ data: null, error: { code: "VALIDATION_ERROR", message: "Meeting update details are invalid." } }, { status: 400 });
    return errorResponse(error);
  }
}
