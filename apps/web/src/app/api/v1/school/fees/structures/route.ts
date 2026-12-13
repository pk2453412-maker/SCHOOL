import { NextRequest } from "next/server";
import {
  feeCategoryCreateSchema,
  feeStructureCreateSchema,
} from "@arclivo/finance/schemas";
import { successResponse } from "@/server/api-response";
import {
  createFeeCategory,
  createVersionedFeeStructure,
  listFeeCategoriesAndStructures,
} from "@/server/finance/fees.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const data = await listFeeCategoriesAndStructures({
      academicSessionId: sp.get("academicSessionId"),
      branchId: sp.get("branchId"),
    });
    return successResponse(data);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as Record<string, unknown>;
    if (body.kind === "CATEGORY") {
      const parsed = feeCategoryCreateSchema.parse(body);
      const category = await createFeeCategory(parsed);
      return successResponse({ category }, 201);
    }
    const parsed = feeStructureCreateSchema.parse(body);
    const created = await createVersionedFeeStructure(parsed);
    return successResponse(created, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
