import type { AgingBucketKey, StudentFeeInvoiceStatus } from "../types/index";
import { maxBigInt, minBigInt, multiplyRatioRoundHalfUp } from "../money";

export type { AgingBucketKey, StudentFeeInvoiceStatus };

export interface LateFeeRuleInput {
  mode: "FIXED" | "DAILY_FIXED" | "PERCENTAGE";
  fixedAmountMinor: bigint;
  dailyAmountMinor: bigint;
  percentageBps: number;
  gracePeriodDays: number;
  maxPenaltyMinor: bigint | null;
}

export function invoiceLifecycleStatus(input: {
  totalMinor: bigint;
  discountMinor: bigint;
  adjustmentMinor?: bigint;
  allocatedMinor: bigint;
  dueDate: Date;
  asOfDate: Date;
  isCancelled: boolean;
  isDraft: boolean;
}): {
  status: StudentFeeInvoiceStatus;
  netPayableMinor: bigint;
  outstandingMinor: bigint;
} {
  if (input.isCancelled) {
    return { status: "CANCELLED", netPayableMinor: 0n, outstandingMinor: 0n };
  }
  const adjustment = input.adjustmentMinor ?? 0n;
  const netPayableMinor = maxBigInt(0n, input.totalMinor - input.discountMinor + adjustment);
  const outstandingMinor = maxBigInt(0n, netPayableMinor - input.allocatedMinor);
  if (input.isDraft) {
    return { status: "DRAFT", netPayableMinor, outstandingMinor };
  }
  if (outstandingMinor === 0n) {
    return { status: "PAID", netPayableMinor, outstandingMinor: 0n };
  }
  if (input.allocatedMinor > 0n) {
    const overdue = input.asOfDate.getTime() > input.dueDate.getTime();
    return {
      status: overdue ? "OVERDUE" : "PARTIALLY_PAID",
      netPayableMinor,
      outstandingMinor,
    };
  }
  const overdue = input.asOfDate.getTime() > input.dueDate.getTime();
  return {
    status: overdue ? "OVERDUE" : "ISSUED",
    netPayableMinor,
    outstandingMinor,
  };
}

export function calculateLateFee(input: {
  rule: LateFeeRuleInput;
  baseOutstandingMinor: bigint;
  dueDate: Date;
  asOfDate: Date;
  alreadyAssessedLateFeeMinor?: bigint;
}): bigint {
  if (input.baseOutstandingMinor <= 0n) return 0n;
  const msPerDay = 86_400_000;
  const dueMidnight = Date.UTC(
    input.dueDate.getUTCFullYear(),
    input.dueDate.getUTCMonth(),
    input.dueDate.getUTCDate(),
  );
  const asOfMidnight = Date.UTC(
    input.asOfDate.getUTCFullYear(),
    input.asOfDate.getUTCMonth(),
    input.asOfDate.getUTCDate(),
  );
  const rawOverdueDays = Math.floor((asOfMidnight - dueMidnight) / msPerDay);
  const chargeableDays = rawOverdueDays - input.rule.gracePeriodDays;
  if (chargeableDays <= 0) return 0n;

  let penalty = 0n;
  if (input.rule.mode === "FIXED") {
    penalty = input.rule.fixedAmountMinor;
  } else if (input.rule.mode === "DAILY_FIXED") {
    penalty = input.rule.dailyAmountMinor * BigInt(chargeableDays);
  } else {
    penalty = multiplyRatioRoundHalfUp(
      input.baseOutstandingMinor,
      BigInt(input.rule.percentageBps),
      10_000n,
    );
  }

  if (input.rule.maxPenaltyMinor !== null) {
    penalty = minBigInt(penalty, input.rule.maxPenaltyMinor);
  }
  const alreadyAssessed = input.alreadyAssessedLateFeeMinor ?? 0n;
  return maxBigInt(0n, penalty - alreadyAssessed);
}

export function invoiceIdempotencyKey(input: {
  schoolId: string;
  studentId: string;
  academicSessionId: string;
  billingPeriodKey: string;
}): string {
  return `FEEINV:${input.schoolId}:${input.academicSessionId}:${input.studentId}:${input.billingPeriodKey}`;
}

export function feeAssignmentIdempotencyKey(input: {
  studentId: string;
  academicSessionId: string;
  structureId: string;
}): string {
  // The school is already part of the database's composite unique key.
  // Keeping this value below the idempotency_key VARCHAR(128) limit avoids
  // duplicating the tenant UUID in the stored key.
  return `FEEASG:${input.academicSessionId}:${input.studentId}:${input.structureId}`;
}

export function classifyInvoiceAging(input: {
  status: StudentFeeInvoiceStatus;
  dueDate: Date;
  asOfDate: Date;
}): { bucket: AgingBucketKey; daysOverdue: number } {
  if (input.status === "DRAFT" || input.status === "CANCELLED" || input.status === "PAID") {
    return { bucket: "CURRENT", daysOverdue: 0 };
  }
  const msPerDay = 86_400_000;
  const dueUtc = Date.UTC(input.dueDate.getUTCFullYear(), input.dueDate.getUTCMonth(), input.dueDate.getUTCDate());
  const asOfUtc = Date.UTC(input.asOfDate.getUTCFullYear(), input.asOfDate.getUTCMonth(), input.asOfDate.getUTCDate());
  const daysOverdue = Math.max(0, Math.floor((asOfUtc - dueUtc) / msPerDay));
  if (daysOverdue === 0) return { bucket: "CURRENT", daysOverdue: 0 };
  if (daysOverdue <= 30) return { bucket: "DAYS_1_30", daysOverdue };
  if (daysOverdue <= 60) return { bucket: "DAYS_31_60", daysOverdue };
  if (daysOverdue <= 90) return { bucket: "DAYS_61_90", daysOverdue };
  return { bucket: "ABOVE_90", daysOverdue };
}

export function isStudentEligibleForScheduledGeneration(input: {
  enrollmentDate: Date;
  withdrawalDate?: Date | null;
  billingPeriodStart: Date;
  billingPeriodEnd: Date;
  studentStatus: string;
}): boolean {
  if (input.studentStatus !== "ACTIVE" && input.studentStatus !== "ADMITTED") return false;
  if (input.enrollmentDate.getTime() > input.billingPeriodEnd.getTime()) return false;
  if (input.withdrawalDate && input.withdrawalDate.getTime() < input.billingPeriodStart.getTime()) {
    return false;
  }
  return true;
}
