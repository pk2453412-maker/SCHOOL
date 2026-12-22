import { erpModuleRegistry, evaluateERPModuleAccess } from "@/features/navigation/erp-module-registry";
import { errorResponse, successResponse } from "@/server/api-response";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export const dynamic = "force-dynamic";

export async function GET() {
  const actor = await getVerifiedSchoolActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Authentication required.", 401);
  try {
    const resolved = await resolveSchoolWorkspaceContext({ actor });
    if (resolved.status !== "READY") {
      return errorResponse(resolved.status, resolved.message, 403);
    }
    const permissions = new Set(resolved.context.permissions);
    const enabledFeatures = new Set(resolved.context.enabledFeatures);
    const modules = erpModuleRegistry.map((mod) =>
      evaluateERPModuleAccess(mod, {
        schoolStatus: resolved.context.schoolStatus,
        permissions,
        enabledFeatures,
        roleKeys: new Set(resolved.context.roleKeys.map((role) => role.toUpperCase())),
      }),
    );
    return successResponse({ modules });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
