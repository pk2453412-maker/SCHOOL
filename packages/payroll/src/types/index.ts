import type { CurrencyCode } from "@arclivo/finance/money";

export type PayrollRunStatus =
  | "DRAFT"
  | "CALCULATING"
  | "REVIEW_REQUIRED"
  | "PENDING_APPROVAL"
  | "APPROVED"
  | "POSTED"
  | "PARTIALLY_PAID"
  | "PAID"
  | "FAILED"
  | "CANCELLED";

export type PayrollEntryStatus =
  | "REVIEW_REQUIRED"
  | "APPROVED"
  | "POSTED"
  | "PARTIALLY_PAID"
  | "PAID"
  | "FAILED";

export type ProrationBasis = "CALENDAR_DAYS" | "SCHEDULED_WORKING_DAYS" | "FIXED_CONTRACTUAL";

export type StatutoryMode =
  | { configured: true; ruleVersionId: string; employeeContributionMinor: bigint; employerContributionMinor: bigint; taxWithholdingMinor: bigint }
  | { configured: false; reviewedExempt: boolean };

export interface SalaryComponentSpec {
  code: string;
  name: string;
  monthlyAmountMinor: bigint;
  proratedByAttendance: boolean;
}

export interface CompensationSegmentInput {
  compensationId: string;
  salaryStructureId: string | null;
  effectiveFrom: Date;
  effectiveTo: Date | null;
  basicMinor: bigint;
  hraMinor: bigint;
  travelAllowanceMinor: bigint;
  specialAllowanceMinor: bigint;
  otherAllowances?: readonly SalaryComponentSpec[];
}

export interface PayslipSnapshotPayload {
  schoolName: string;
  schoolAddress: string;
  branchName: string;
  payslipNumber: string;
  periodLabel: string;
  payDateIso: string;
  employeeCode: string;
  employeeName: string;
  departmentName: string;
  designationName: string;
  currency: CurrencyCode;
  payableUnits: number;
  denominatorUnits: number;
  earnings: Array<{ code: string; name: string; amountMinor: bigint }>;
  deductions: Array<{ code: string; name: string; amountMinor: bigint }>;
  employerContributions: Array<{ code: string; name: string; amountMinor: bigint }>;
  grossEarningsMinor: bigint;
  totalDeductionsMinor: bigint;
  netSalaryMinor: bigint;
  paymentStatus: "UNPAID" | "PARTIALLY_PAID" | "PAID";
  paidDateIso?: string | null;
  signatoryName?: string | null;
}
