import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { transitionVisitorAppointment } from "@/server/operations/front-office.service";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ appointmentId: string }> },
) {
  try {
    const { appointmentId } = await context.params;
    return successResponse({
      appointment: await transitionVisitorAppointment(appointmentId, await request.json()),
    });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
