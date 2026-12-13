import { NextRequest } from "next/server";
import { invoiceGenerateSchema } from "@arclivo/finance/schemas";
import { successResponse } from "@/server/api-response";
import { generateFeeInvoicesForAssignments } from "@/server/finance/fees.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function POST(req: NextRequest) {
  try {
    const parsed = invoiceGenerateSchema.parse(await req.json());
    const result = await generateFeeInvoicesForAssignments(parsed);
    return successResponse(result, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
