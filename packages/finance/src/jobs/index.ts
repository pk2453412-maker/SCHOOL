export const FINANCE_QUEUE_NAME = "arclivo-finance" as const;

export const FINANCE_JOB_NAMES = [
  "finance.generate-fee-invoices",
  "finance.calculate-late-fees",
  "finance.send-fee-reminders",
  "finance.generate-receipt",
  "finance.reconcile-payments",
  "finance.process-webhook",
  "finance.process-import",
  "finance.generate-export",
  "finance.reconcile-ledger",
] as const;

export type FinanceJobName = (typeof FINANCE_JOB_NAMES)[number];

export interface FinanceJobPayloadMap {
  "finance.generate-fee-invoices": {
    schoolId: string;
    academicSessionId: string;
    branchId: string;
    billingPeriodKey: string;
    actorUserId: string;
    jobRunId: string;
  };
  "finance.calculate-late-fees": {
    schoolId: string;
    asOfDateIso: string;
    actorUserId: string;
    jobRunId: string;
  };
  "finance.send-fee-reminders": {
    schoolId: string;
    reminderRuleId?: string;
    asOfDateIso: string;
    jobRunId: string;
  };
  "finance.generate-receipt": {
    schoolId: string;
    paymentId: string;
    receiptId: string;
    layout?: "A4" | "COMPACT_80MM";
  };
  "finance.reconcile-payments": {
    schoolId: string;
    provider?: "RAZORPAY" | "CASHFREE";
    jobRunId: string;
  };
  "finance.process-webhook": {
    schoolId: string;
    webhookEventId: string;
  };
  "finance.process-import": {
    schoolId: string;
    batchId: string;
    actorUserId: string;
  };
  "finance.generate-export": {
    schoolId: string;
    exportType: "TRIAL_BALANCE" | "GENERAL_LEDGER" | "OUTSTANDING_FEES" | "CASHBOOK" | "BANKBOOK";
    format: "CSV" | "XLSX" | "PDF";
    actorUserId: string;
    jobRunId: string;
  };
  "finance.reconcile-ledger": {
    schoolId: string;
    financialYearId: string;
    jobRunId: string;
  };
}

export function buildFinanceJobId<K extends FinanceJobName>(
  jobName: K,
  schoolId: string,
  uniqueBusinessKey: string,
): string {
  const safeKey = uniqueBusinessKey.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 64);
  return `${jobName}__${schoolId}__${safeKey}`;
}

export async function executeFinanceBackgroundJob(
  jobName: string,
  payload: unknown,
): Promise<{ ok: boolean; jobName: string; schoolId: string | null }> {
  const record = (payload && typeof payload === "object" ? payload : {}) as Record<string, unknown>;
  const schoolId = typeof record.schoolId === "string" ? record.schoolId : null;
  if (!schoolId) {
    throw new Error(`Tenant schoolId is required for finance background job ${jobName}`);
  }
  if (!FINANCE_JOB_NAMES.includes(jobName as FinanceJobName)) {
    throw new Error(`Unsupported finance background job: ${jobName}`);
  }
  return { ok: true, jobName, schoolId };
}
