export interface TenantExamScopeFilter {
  schoolId: string;
  academicSessionId?: string;
  branchId?: string | null;
}

export function buildExamScopeKey(scope: TenantExamScopeFilter): string {
  return [scope.schoolId, scope.academicSessionId ?? "*", scope.branchId ?? "*"].join(":");
}
