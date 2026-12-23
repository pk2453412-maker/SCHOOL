import { type NextRequest } from "next/server";
import { errorResponse, successResponse } from "@/server/api-response";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import { upsertBudgetPolicy } from "@/server/communication/campaigns-dispatch.service";
import { runCommunicationTransaction } from "@/server/communication/communication-auth";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export const dynamic = "force-dynamic";

export async function GET() {
  const actor = await getVerifiedSchoolActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Authentication required.", 401);
  try {
    const data = await runCommunicationTransaction(
      ["school.communication.view", "communication.view"],
      async (tx, scope) => {
        const now = new Date();
        const periodKey = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
        const [budgets, usage] = await Promise.all([
          tx.communicationBudget.findMany({
            where: { schoolId: scope.schoolId },
            orderBy: [{ billingPeriod: "desc" }],
            take: 24,
          }),
          tx.communicationUsage.findMany({
            where: { schoolId: scope.schoolId, billingPeriod: periodKey },
          }),
        ]);
        const serialized = JSON.parse(
          JSON.stringify({ billingPeriod: periodKey, budgets, usage }, (_k, v) =>
            typeof v === "bigint" ? v.toString() : v,
          ),
        );
        return serialized;
      },
      { requireFeatureKey: "communication", allowSuspendedSchoolReadOnly: true },
    );
    return successResponse(data);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    return successResponse(await upsertBudgetPolicy(body), 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
