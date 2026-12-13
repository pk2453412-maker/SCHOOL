export const authorizationScopes = [
  "PLATFORM",
  "SCHOOL",
  "BRANCH",
  "CLASS",
  "SUBJECT",
  "ASSIGNED",
  "OWN",
  "LINKED",
] as const;

export type AuthorizationScope = (typeof authorizationScopes)[number];
export type RoleContext = "PLATFORM" | "SCHOOL";
export type PermissionRisk = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
export type PermissionStatus = "IMPLEMENTED" | "PLANNED" | "DISABLED";
export type PermissionEffect = "ALLOW" | "DENY";

export interface PermissionDefinition {
  key: string;
  displayName: string;
  description: string;
  module: string;
  action: string;
  allowedScopes: readonly AuthorizationScope[];
  contexts: readonly RoleContext[];
  risk: PermissionRisk;
  delegable: boolean;
  featureKey?: string;
  status: PermissionStatus;
}

export interface RoleGrantTemplate {
  permissionKey: string;
  scopes: readonly AuthorizationScope[];
}

export interface RoleTemplate {
  key: string;
  displayName: string;
  description: string;
  context: RoleContext;
  protected: boolean;
  requiresTwoFactor: boolean;
  delegationRestricted: boolean;
  permissions: readonly RoleGrantTemplate[];
}

export interface AuthorizationResource {
  schoolId: string;
  branchId?: string;
  ownerMembershipId?: string;
  assignedMembershipIds?: readonly string[];
  linkedMembershipIds?: readonly string[];
}

export interface AuthorizationGrant {
  permissionKey: string;
  scopes: readonly AuthorizationScope[];
  schoolId: string | null;
  branchId: string | null;
  restrictedResourceIds: readonly string[];
}

export interface AuthorizationDecision {
  allowed: boolean;
  reason:
    | "allowed"
    | "unauthenticated"
    | "inactive_membership"
    | "inactive_school"
    | "missing_context"
    | "unknown_permission"
    | "permission_not_implemented"
    | "feature_disabled"
    | "scope_denied"
    | "explicit_deny"
    | "two_factor_required";
  permission: string;
  scope?: AuthorizationScope;
  policyVersion: number;
  requestId: string;
}

export interface AuthorizationSubject {
  authenticated: boolean;
  accountActive: boolean;
  membershipActive: boolean;
  schoolActive: boolean;
  schoolId: string | null;
  membershipId: string | null;
  context: RoleContext;
  twoFactorVerified: boolean;
  twoFactorRequired: boolean;
  grants: readonly AuthorizationGrant[];
  denies: readonly AuthorizationGrant[];
}

export interface AuthorizationRequest {
  permission: string;
  permissionDefinition?: PermissionDefinition;
  subject: AuthorizationSubject;
  resource?: AuthorizationResource;
  resourcePolicyVerified?: boolean;
  featureEnabled?: boolean;
  policyVersion: number;
  requestId: string;
}
