import type { NextRequest } from "next/server";
import { z } from "zod";
import { successResponse } from "@/server/api-response";
import { resolveLibraryStudentCard } from "@/server/library/library-phase2.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

const scanSchema = z
  .object({
    libraryId: z.uuid(),
    code: z.string().trim().min(1).max(512),
  })
  .strict();

export async function POST(request: NextRequest) {
  try {
    const { libraryId, code } = scanSchema.parse(await request.json());
    return successResponse(await resolveLibraryStudentCard(libraryId, code));
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
