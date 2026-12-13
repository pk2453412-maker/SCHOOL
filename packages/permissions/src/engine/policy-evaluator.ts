import type {
  AuthorizationDecision,
  AuthorizationGrant,
  AuthorizationRequest,
  AuthorizationScope,
} from "../types/authorization";

function scopeMatches(
  scope: AuthorizationScope,
  grant: AuthorizationGrant,
  request: AuthorizationRequest,
): boolean {
  const { subject, resource, resourcePolicyVerified } = request;

  if (scope === "PLATFORM") return subject.context === "PLATFORM" && subject.schoolId === null;
  if (subject.context !== "SCHOOL" || !subject.schoolId) return false;
  if (resource && resource.schoolId !== subject.schoolId) return false;
  if (grant.schoolId !== null && grant.schoolId !== subject.schoolId) return false;

  if (scope === "SCHOOL") {
    if (grant.branchId !== null || grant.restrictedResourceIds.length > 0) return false;
    return true;
  }

  if (scope === "BRANCH") {
    if (!resource?.branchId || !resourcePolicyVerified) return false;
    return grant.branchId === resource.branchId || grant.restrictedResourceIds.includes(resource.branchId);
  }

  if (scope === "OWN") {
    return Boolean(resourcePolicyVerified && subject.membershipId && resource?.ownerMembershipId === subject.membershipId);
  }

  if (scope === "LINKED") {
    return Boolean(
      resourcePolicyVerified &&
      subject.membershipId &&
      resource?.linkedMembershipIds?.includes(subject.membershipId),
    );
  }

  if (scope === "ASSIGNED") {
    return Boolean(
      resourcePolicyVerified &&
      subject.membershipId &&
      resource?.assignedMembershipIds?.includes(subject.membershipId),
    );
  }

  return false;
}

function grantApplies(grant: AuthorizationGrant, request: AuthorizationRequest): boolean {
  if (grant.permissionKey !== request.permission) return false;
  const definition = request.permissionDefinition;
  if (!definition) return false;

  return grant.scopes.some(
    (scope) => definition.allowedScopes.includes(scope) && scopeMatches(scope, grant, request),
  );
}

function decision(
  request: AuthorizationRequest,
  allowed: boolean,
  reason: AuthorizationDecision["reason"],
  scope?: AuthorizationScope,
): AuthorizationDecision {
  return {
    allowed,
    reason,
    permission: request.permission,
    ...(scope ? { scope } : {}),
    policyVersion: request.policyVersion,
    requestId: request.requestId,
  };
}

export function evaluateAuthorization(request: AuthorizationRequest): AuthorizationDecision {
  const { subject, permissionDefinition } = request;

  if (!subject.authenticated || !subject.accountActive) {
    return decision(request, false, "unauthenticated");
  }
  if (!subject.membershipActive) return decision(request, false, "inactive_membership");
  if (subject.context === "SCHOOL" && !subject.schoolActive) {
    return decision(request, false, "inactive_school");
  }
  if (!permissionDefinition || permissionDefinition.key !== request.permission) {
    return decision(request, false, "unknown_permission");
  }
  if (permissionDefinition.status !== "IMPLEMENTED") {
    return decision(request, false, "permission_not_implemented");
  }
  if (permissionDefinition.contexts.includes(subject.context) === false) {
    return decision(request, false, "missing_context");
  }
  if (subject.context === "SCHOOL" && !subject.schoolId) {
    return decision(request, false, "missing_context");
  }
  if (permissionDefinition.featureKey && request.featureEnabled !== true) {
    return decision(request, false, "feature_disabled");
  }
  if ((subject.twoFactorRequired || permissionDefinition.risk === "CRITICAL") && !subject.twoFactorVerified) {
    return decision(request, false, "two_factor_required");
  }

  const applicableDenial = subject.denies.find((grant) => grantApplies(grant, request));
  if (applicableDenial) return decision(request, false, "explicit_deny");

  const applicableGrant = subject.grants
    .map((grant) => ({
      grant,
      scope: grant.scopes.find(
        (scope) =>
          permissionDefinition.allowedScopes.includes(scope) &&
          scopeMatches(scope, grant, request),
      ),
    }))
    .find((candidate) => candidate.scope !== undefined);

  if (!applicableGrant?.scope) return decision(request, false, "scope_denied");
  return decision(request, true, "allowed", applicableGrant.scope);
}
