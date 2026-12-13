import { NextRequest } from "next/server";
import { z } from "zod";
import { successResponse } from "@/server/api-response";
import { publishOrScheduleResultVersion } from "@/server/examinations/marks-results.service";
import { cancelScheduledResultPublication } from "@/server/examinations/examinations-queries.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

const cancelSchema = z.object({
  publicationId: z.string().uuid(),
  reason: z.string().trim().min(3).max(400),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const publication = await publishOrScheduleResultVersion(id, await req.json().catch(() => ({})));
    return successResponse({ publication }, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const body = cancelSchema.parse(await req.json());
    const publication = await cancelScheduledResultPublication(body.publicationId, body.reason);
    return successResponse({ publication });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
