export interface ReportShareEvaluationInput {
  reportSchoolId: string;
  recipientSchoolId: string;
  recipientPermissions: ReadonlySet<string>;
  requiredReportPermissions: readonly string[];
  expiresAtUtc?: Date | null;
  revokedAtUtc?: Date | null;
  now?: Date;
}

export function canAccessSharedReport(input: ReportShareEvaluationInput): { allowed: boolean; reason?: string } {
  const now = input.now ?? new Date();
  if (input.reportSchoolId !== input.recipientSchoolId) {
    return { allowed: false, reason: "TENANT_ISOLATION_VIOLATION" };
  }
  if (input.revokedAtUtc) {
    return { allowed: false, reason: "SHARE_REVOKED" };
  }
  if (input.expiresAtUtc && input.expiresAtUtc <= now) {
    return { allowed: false, reason: "SHARE_EXPIRED" };
  }
  const hasPerm = input.requiredReportPermissions.some((p) => input.recipientPermissions.has(p));
  if (!hasPerm) {
    return { allowed: false, reason: "RECIPIENT_LACKS_REPORT_PERMISSION" };
  }
  return { allowed: true };
}
