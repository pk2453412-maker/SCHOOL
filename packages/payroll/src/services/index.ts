import type { CalculatePayrollEntryInput, CalculatedPayrollEntryResult } from "../calculations";
import { calculatePayrollEntry, hashPayrollSnapshot } from "../calculations";

export function calculateBatchPayrollRunEntries(inputs: readonly CalculatePayrollEntryInput[]): {
  entries: CalculatedPayrollEntryResult[];
  totalGrossMinor: bigint;
  totalDeductionsMinor: bigint;
  totalNetPayableMinor: bigint;
  totalEmployerContributionMinor: bigint;
  hasBlockingFlags: boolean;
  snapshotHash: string;
} {
  const entries = inputs.map((item) => calculatePayrollEntry(item));
  let totalGrossMinor = 0n;
  let totalDeductionsMinor = 0n;
  let totalNetPayableMinor = 0n;
  let totalEmployerContributionMinor = 0n;
  let hasBlockingFlags = false;

  for (const e of entries) {
    totalGrossMinor += e.grossEarningsMinor;
    totalDeductionsMinor += e.totalDeductionsMinor;
    totalNetPayableMinor += e.netSalaryMinor;
    totalEmployerContributionMinor += e.employerContributionMinor;
    if (e.reviewFlags.length > 0) hasBlockingFlags = true;
  }

  const snapshotHash = hashPayrollSnapshot({
    entries: entries.map((e) => ({
      employeeId: e.employeeId,
      gross: e.grossEarningsMinor.toString(),
      deductions: e.totalDeductionsMinor.toString(),
      net: e.netSalaryMinor.toString(),
      employer: e.employerContributionMinor.toString(),
      flags: e.reviewFlags,
    })),
  });

  return {
    entries,
    totalGrossMinor,
    totalDeductionsMinor,
    totalNetPayableMinor,
    totalEmployerContributionMinor,
    hasBlockingFlags,
    snapshotHash,
  };
}
