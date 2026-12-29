import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { errorResponse, successResponse } from "@/server/api-response";
import { respondPlatformError } from "@/server/platform/platform-api";
import { changeSchoolTrial, confirmPaidSchoolSubscription, updateSchoolLifecycle } from "@/server/platform/school-control-operations.service";
import { setSchoolControlModule } from "@/server/platform/school-module-control.service";
import { saveSchoolOnboarding } from "@/server/platform/school-onboarding.service";

import { attachSchoolSalesOnboarding, planSchoolAcademicSession, updateSchoolBranding, updateSchoolControlBranch } from "@/server/platform/school-control-settings.service";

import { changeSchoolManagementAccountAccess, issueSchoolInvitation, removeSchoolAccountRole, revokeSchoolInvitation } from "@/server/platform/school-accounts.service";

import { previewSchoolEmail, sendSchoolEmail } from "@/server/platform/school-communication.service";

import { saveSchoolPlan } from "@/server/platform/school-plan.service";

const handlers = { "custom-plan": saveSchoolPlan, branding: updateSchoolBranding, "account-access": changeSchoolManagementAccountAccess, "preview-email": previewSchoolEmail, "send-email": sendSchoolEmail, "invite-account": issueSchoolInvitation, "revoke-invitation": revokeSchoolInvitation, "remove-account-role": removeSchoolAccountRole, branch: updateSchoolControlBranch, academic: planSchoolAcademicSession, "sales-link": attachSchoolSalesOnboarding, trial: changeSchoolTrial, "confirm-payment": confirmPaidSchoolSubscription, lifecycle: updateSchoolLifecycle, module: setSchoolControlModule, onboarding: saveSchoolOnboarding };

export async function POST(request: Request, { params }: { params: Promise<{ schoolId: string; action: string }> }) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Sign in to manage the school.", 401);
  const { schoolId, action } = await params;
  if (!Object.hasOwn(handlers, action)) return errorResponse("NOT_FOUND", "Unknown school action.", 404);
  try {
    const response = successResponse(await handlers[action as keyof typeof handlers](actor, schoolId, await request.json().catch(() => null)));
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  } catch (error) {
    return respondPlatformError(error);
  }
}
