import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import {
  checkDuplicates,
  getStudentCapacityAndAdmissionMetadata,
  saveAdmissionNumberConfig,
} from "@/server/students/student-admissions.service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const data = await getStudentCapacityAndAdmissionMetadata();
    return successResponse(data);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      action?: "CHECK_DUPLICATES" | "SAVE_NUMBER_CONFIG";
      probe?: Parameters<typeof checkDuplicates>[0];
      config?: unknown;
    };
    if (body.action === "SAVE_NUMBER_CONFIG") {
      const saved = await saveAdmissionNumberConfig(body.config);
      return successResponse(saved);
    }
    const candidates = await checkDuplicates(
      body.probe ?? { firstName: "", lastName: "" },
    );
    return successResponse({ candidates });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
