import type { FeeStructureStatus } from "../types/index";

export interface FeeStructureItemDefinition {
  feeCategoryId: string;
  categoryCode: string;
  categoryName: string;
  amountMinor: bigint;
  isOptional: boolean;
  isRefundableDeposit: boolean;
}

export function calculateStructureTotalMinor(items: readonly FeeStructureItemDefinition[]): bigint {
  let total = 0n;
  for (const item of items) {
    if (item.amountMinor < 0n) {
      throw new RangeError(`Fee structure amount cannot be negative for ${item.categoryCode}`);
    }
    total += item.amountMinor;
  }
  return total;
}

export function assertCanTransitionFeeStructureStatus(
  from: FeeStructureStatus,
  to: FeeStructureStatus,
): void {
  const allowed: Record<FeeStructureStatus, readonly FeeStructureStatus[]> = {
    DRAFT: ["PENDING_APPROVAL", "ARCHIVED"],
    PENDING_APPROVAL: ["APPROVED", "DRAFT", "ARCHIVED"],
    APPROVED: ["ACTIVE", "ARCHIVED"],
    ACTIVE: ["ARCHIVED"],
    ARCHIVED: [],
  };
  if (!allowed[from].includes(to)) {
    throw new Error(`Invalid fee structure transition: ${from} -> ${to}`);
  }
}

export function verifyStudentFeeAssignmentEligibility(input: {
  studentStatus: string;
  studentSchoolId: string;
  structureSchoolId: string;
  academicSessionId: string;
  structureSessionId: string;
  alreadyAssignedCount: number;
}): void {
  if (input.studentSchoolId !== input.structureSchoolId) {
    throw new Error("Cross-tenant fee structure assignment is forbidden");
  }
  if (input.academicSessionId !== input.structureSessionId) {
    throw new Error("Student academic session does not match fee structure session");
  }
  if (input.studentStatus !== "ACTIVE" && input.studentStatus !== "ADMITTED") {
    throw new Error(`Ineligible student lifecycle status (${input.studentStatus}) for new fee assignment`);
  }
  if (input.alreadyAssignedCount > 0) {
    throw new Error("Duplicate fee structure assignment prevented for this student and academic session");
  }
}

export function filterEligibleStructureItemsForStudent(
  items: readonly FeeStructureItemDefinition[],
  optedInCategoryIds: ReadonlySet<string>,
): FeeStructureItemDefinition[] {
  return items.filter((item) => !item.isOptional || optedInCategoryIds.has(item.feeCategoryId));
}
