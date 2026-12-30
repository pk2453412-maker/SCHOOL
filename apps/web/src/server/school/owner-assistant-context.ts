import "server-only";
import { createHash } from "node:crypto";
import type { SchoolWorkspaceContext } from "@/server/workspace/workspace.service";

// A stale tab must never silently switch to another signed-in workspace.
export function ownerContextKey(c: SchoolWorkspaceContext) {
  return createHash("sha256")
    .update(
      JSON.stringify([
        c.schoolId,
        c.userId,
        c.membershipId,
        c.branchId,
        [...c.authorizedBranchIds].sort(),
        c.academicSessionId,
        c.policyVersion,
        c.planVersion,
      ]),
    )
    .digest("hex");
}
