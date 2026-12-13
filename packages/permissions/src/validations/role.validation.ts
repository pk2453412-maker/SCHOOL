import { z } from "zod";
import { isPermissionKey } from "../registry/permission-registry";

const grantSchema = z.object({
  permissionKey: z.string().refine(isPermissionKey, "Unknown permission key"),
  scopes: z.array(z.enum(["SCHOOL", "BRANCH", "CLASS", "SUBJECT", "ASSIGNED", "OWN", "LINKED"])).min(1),
}).strict();

export const customRoleInputSchema = z.object({
  displayName: z.string().trim().min(2).max(120),
  description: z.string().trim().min(1).max(500),
  cloneRoleId: z.uuid().optional(),
  grants: z.array(grantSchema).max(250).default([]),
}).strict().superRefine((value, context) => {
  if (!value.cloneRoleId && value.grants.length === 0) {
    context.addIssue({ code: "custom", path: ["grants"], message: "Add at least one grant or clone an existing role" });
  }
  const keys = new Set<string>();
  value.grants.forEach((grant, index) => {
    if (keys.has(grant.permissionKey)) {
      context.addIssue({
        code: "custom",
        path: ["grants", index, "permissionKey"],
        message: "Duplicate permission grants are not allowed",
      });
    }
    keys.add(grant.permissionKey);
    if (new Set(grant.scopes).size !== grant.scopes.length) {
      context.addIssue({
        code: "custom",
        path: ["grants", index, "scopes"],
        message: "Duplicate scopes are not allowed",
      });
    }
  });
});

export const roleAssignmentInputSchema = z.object({
  membershipId: z.uuid(),
  roleId: z.uuid(),
  branchId: z.uuid().optional(),
  reason: z.string().trim().min(8).max(500),
  expiresAt: z.iso.datetime().optional(),
}).strict();

export const revokeRoleAssignmentInputSchema = z.object({
  reason: z.string().trim().min(8).max(500),
}).strict();

export type CustomRoleInput = z.infer<typeof customRoleInputSchema>;
export type RoleAssignmentInput = z.infer<typeof roleAssignmentInputSchema>;
