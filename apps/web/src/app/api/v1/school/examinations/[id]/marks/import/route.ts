import { NextRequest } from "next/server";
import { z } from "zod";
import { successResponse } from "@/server/api-response";
import { previewAndConfirmMarksCsvImport } from "@/server/examinations/marks-results.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

const importBodySchema = z.object({
  fileName: z.string().trim().min(1).max(255),
  csvText: z.string().min(5),
  confirmImport: z.boolean().default(false),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const parsed = importBodySchema.parse(await req.json());
    const batch = await previewAndConfirmMarksCsvImport({
      examinationId: id,
      fileName: parsed.fileName,
      csvText: parsed.csvText,
      confirmImport: parsed.confirmImport,
    });
    return successResponse({ batch }, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
