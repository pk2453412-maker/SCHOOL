export interface CommunicationRepositoryScope {
  schoolId: string;
  branchId?: string | null;
}

export function buildTenantScopedWhere(scope: CommunicationRepositoryScope): {
  schoolId: string;
  branchId?: string;
} {
  return scope.branchId
    ? { schoolId: scope.schoolId, branchId: scope.branchId }
    : { schoolId: scope.schoolId };
}
