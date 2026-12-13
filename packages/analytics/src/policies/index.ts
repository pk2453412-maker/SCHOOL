export function applySmallCohortPrivacySuppression<T extends Record<string, unknown>>(
  rows: readonly T[],
  countField: string,
  sensitiveFields: readonly string[],
  minCohortSize = 5,
): Array<T & { _suppressedSmallCohort?: boolean }> {
  return rows.map((row) => {
    const cnt = Number(row[countField] ?? 0);
    if (Number.isFinite(cnt) && cnt > 0 && cnt < minCohortSize) {
      const masked: Record<string, unknown> = { ...row, _suppressedSmallCohort: true };
      for (const sf of sensitiveFields) {
        if (sf in masked) masked[sf] = null;
      }
      return masked as T & { _suppressedSmallCohort?: boolean };
    }
    return { ...row };
  });
}

export function assertSeparateSaasAndSchoolFinances(input: {
  scope: "PLATFORM_SAAS" | "SCHOOL_FINANCE";
  sourceTable: string;
}): void {
  if (input.scope === "PLATFORM_SAAS" && /(fee_payments|fee_invoices|financial_journals|payroll)/i.test(input.sourceTable)) {
    throw new Error(
      "SECURITY_VIOLATION: School student fees or journals cannot be counted into ArclivoLabs SaaS platform revenue.",
    );
  }
}
