export const PAYROLL_QUEUE_NAME = "arclivo-payroll" as const;

export const PAYROLL_JOB_NAMES = [
  "payroll.calculate-run",
  "payroll.generate-payslips",
  "payroll.process-approved-adjustments",
  "payroll.reconcile-disbursements",
  "payroll.generate-reports",
] as const;

export type PayrollJobName = (typeof PAYROLL_JOB_NAMES)[number];

export interface PayrollJobPayloadMap {
  "payroll.calculate-run": {
    schoolId: string;
    runId: string;
    actorUserId: string;
  };
  "payroll.generate-payslips": {
    schoolId: string;
    runId: string;
    actorUserId: string;
  };
  "payroll.process-approved-adjustments": {
    schoolId: string;
    periodId: string;
    actorUserId: string;
  };
  "payroll.reconcile-disbursements": {
    schoolId: string;
    runId: string;
    disbursementId: string;
  };
  "payroll.generate-reports": {
    schoolId: string;
    runId: string;
    reportKind: "SALARY_REGISTER" | "DEPARTMENT_SUMMARY" | "ADVANCE_RECOVERY";
    format: "CSV" | "XLSX";
    actorUserId: string;
  };
}

export function buildPayrollJobId<K extends PayrollJobName>(
  jobName: K,
  schoolId: string,
  uniqueKey: string,
): string {
  const safe = uniqueKey.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 64);
  return `${jobName}__${schoolId}__${safe}`;
}

export async function executePayrollBackgroundJob(
  jobName: string,
  payload: unknown,
): Promise<{ ok: boolean; jobName: string; schoolId: string | null }> {
  const record = (payload && typeof payload === "object" ? payload : {}) as Record<string, unknown>;
  const schoolId = typeof record.schoolId === "string" ? record.schoolId : null;
  if (!schoolId) {
    throw new Error(`Tenant schoolId is required for payroll background job ${jobName}`);
  }
  if (!PAYROLL_JOB_NAMES.includes(jobName as PayrollJobName)) {
    throw new Error(`Unsupported payroll background job: ${jobName}`);
  }
  return { ok: true, jobName, schoolId };
}
