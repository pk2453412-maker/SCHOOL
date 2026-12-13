import {
  normalizePersonName,
  normalizePhoneDigits,
  sanitizeSpreadsheetCell,
  validateCustomFieldValue,
} from "@arclivo/students/policies";
import {
  billableEmployeeStatuses,
  type CompensationBreakdown,
  type DuplicateEmployeeCandidate,
  type EmployeeLifecycleStatus,
  type EmployeeNumberConfigRecord,
  type EmploymentOfferStatus,
  type PaymentFrequency,
  type PerformanceReviewStatus,
  type RecruitmentPipelineStage,
  type SalaryComponentDefinition,
} from "../types/index";

export { normalizePersonName, normalizePhoneDigits, sanitizeSpreadsheetCell, validateCustomFieldValue };

export const ALLOWED_EMPLOYEE_LIFECYCLE_TRANSITIONS: Record<
  EmployeeLifecycleStatus,
  readonly EmployeeLifecycleStatus[]
> = {
  DRAFT: ["ONBOARDING", "ACTIVE", "ARCHIVED"],
  ONBOARDING: ["ACTIVE", "RESIGNED", "TERMINATED", "ARCHIVED"],
  ACTIVE: ["ON_LEAVE", "SUSPENDED", "RESIGNED", "TERMINATED", "RETIRED", "CONTRACT_ENDED"],
  ON_LEAVE: ["ACTIVE", "SUSPENDED", "RESIGNED", "TERMINATED", "RETIRED", "CONTRACT_ENDED"],
  SUSPENDED: ["ACTIVE", "RESIGNED", "TERMINATED", "CONTRACT_ENDED"],
  RESIGNED: ["ACTIVE", "ARCHIVED"],
  TERMINATED: ["ARCHIVED"],
  RETIRED: ["ACTIVE", "ARCHIVED"],
  CONTRACT_ENDED: ["ACTIVE", "ARCHIVED"],
  ARCHIVED: [],
};

export function isValidEmployeeLifecycleTransition(
  fromStatus: EmployeeLifecycleStatus,
  toStatus: EmployeeLifecycleStatus,
): boolean {
  if (fromStatus === toStatus) return true;
  return ALLOWED_EMPLOYEE_LIFECYCLE_TRANSITIONS[fromStatus].includes(toStatus);
}

export function isBillableEmployeeStatus(status: EmployeeLifecycleStatus): boolean {
  return billableEmployeeStatuses.includes(status);
}

export const ALLOWED_RECRUITMENT_STAGE_TRANSITIONS: Record<
  RecruitmentPipelineStage,
  readonly RecruitmentPipelineStage[]
> = {
  APPLIED: ["UNDER_REVIEW", "SHORTLISTED", "REJECTED", "WITHDRAWN"],
  UNDER_REVIEW: ["SHORTLISTED", "INTERVIEW_SCHEDULED", "REJECTED", "WITHDRAWN"],
  SHORTLISTED: ["INTERVIEW_SCHEDULED", "SELECTED", "REJECTED", "WITHDRAWN"],
  INTERVIEW_SCHEDULED: ["INTERVIEW_COMPLETED", "SHORTLISTED", "REJECTED", "WITHDRAWN"],
  INTERVIEW_COMPLETED: ["INTERVIEW_SCHEDULED", "SELECTED", "REJECTED", "WITHDRAWN"],
  SELECTED: ["OFFER_PENDING", "OFFER_SENT", "REJECTED", "WITHDRAWN"],
  OFFER_PENDING: ["OFFER_SENT", "REJECTED", "WITHDRAWN"],
  OFFER_SENT: ["OFFER_ACCEPTED", "REJECTED", "WITHDRAWN"],
  OFFER_ACCEPTED: ["ONBOARDING", "HIRED", "WITHDRAWN"],
  ONBOARDING: ["HIRED", "WITHDRAWN"],
  HIRED: [],
  REJECTED: ["UNDER_REVIEW"],
  WITHDRAWN: [],
};

export function isValidRecruitmentStageTransition(
  fromStage: RecruitmentPipelineStage,
  toStage: RecruitmentPipelineStage,
): boolean {
  if (fromStage === toStage) return true;
  return ALLOWED_RECRUITMENT_STAGE_TRANSITIONS[fromStage].includes(toStage);
}

export const ALLOWED_OFFER_TRANSITIONS: Record<EmploymentOfferStatus, readonly EmploymentOfferStatus[]> = {
  DRAFT: ["APPROVED", "WITHDRAWN"],
  APPROVED: ["ISSUED", "WITHDRAWN"],
  ISSUED: ["ACCEPTED", "DECLINED", "EXPIRED", "WITHDRAWN"],
  ACCEPTED: ["WITHDRAWN"],
  DECLINED: [],
  EXPIRED: [],
  WITHDRAWN: [],
};

export function isValidOfferTransition(fromStatus: EmploymentOfferStatus, toStatus: EmploymentOfferStatus): boolean {
  if (fromStatus === toStatus) return true;
  return ALLOWED_OFFER_TRANSITIONS[fromStatus].includes(toStatus);
}

export const ALLOWED_PERFORMANCE_REVIEW_TRANSITIONS: Record<
  PerformanceReviewStatus,
  readonly PerformanceReviewStatus[]
> = {
  DRAFT: ["SUBMITTED"],
  SUBMITTED: ["UNDER_REVIEW", "APPROVED"],
  UNDER_REVIEW: ["APPROVED", "DRAFT"],
  APPROVED: ["ACKNOWLEDGED", "CLOSED"],
  ACKNOWLEDGED: ["CLOSED"],
  CLOSED: [],
};

export function isValidPerformanceReviewTransition(
  fromStatus: PerformanceReviewStatus,
  toStatus: PerformanceReviewStatus,
): boolean {
  if (fromStatus === toStatus) return true;
  return ALLOWED_PERFORMANCE_REVIEW_TRANSITIONS[fromStatus].includes(toStatus);
}

/**
 * Prevents self-reference and circular hierarchies across both Department parent trees
 * and Employee reporting manager graphs.
 */
export function assertNoCircularHierarchy(
  parentByNodeId: Map<string, string | null | undefined>,
  childId: string,
  proposedParentId: string | null | undefined,
  entityLabel = "Hierarchy",
): void {
  if (!proposedParentId) return;
  if (childId === proposedParentId) {
    throw new Error(`${entityLabel} cannot reference itself.`);
  }
  const visited = new Set<string>([childId]);
  let cursor: string | null | undefined = proposedParentId;
  while (cursor) {
    if (visited.has(cursor)) {
      throw new Error(`Circular ${entityLabel.toLowerCase()} relationship detected.`);
    }
    visited.add(cursor);
    cursor = parentByNodeId.get(cursor) ?? null;
  }
}

export function formatEmployeeCode(
  config: Pick<EmployeeNumberConfigRecord, "prefix" | "includeYear" | "padding">,
  sequenceNumber: number,
  joiningYear: number,
): string {
  const rawPrefix = config.prefix.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "") || "EMP-";
  const prefixWithDash = rawPrefix.endsWith("-") ? rawPrefix : `${rawPrefix}-`;
  const seq = String(Math.max(1, Math.trunc(sequenceNumber))).padStart(
    Math.min(Math.max(config.padding ?? 6, 3), 10),
    "0",
  );
  return config.includeYear ? `${prefixWithDash}${joiningYear}-${seq}` : `${prefixWithDash}${seq}`;
}

export interface DuplicateEmployeeProbe {
  employeeCode?: string | null;
  legacyCode?: string | null;
  officialEmail?: string | null;
  personalPhone?: string | null;
  firstName: string;
  lastName: string;
  dateOfBirth?: string | null;
}

export interface ExistingEmployeeDuplicateRow {
  employeeId: string;
  employeeCode: string;
  legacyCode?: string | null;
  displayName: string;
  normalizedOfficialEmail: string | null;
  normalizedPhone: string | null;
  dateOfBirth: string | null;
  branchName: string | null;
  status: EmployeeLifecycleStatus;
}

/**
 * Evaluates weighted duplicate employee signals without auto-merging identities.
 */
export function findDuplicateEmployeeCandidates(
  probe: DuplicateEmployeeProbe,
  existing: ExistingEmployeeDuplicateRow[],
): DuplicateEmployeeCandidate[] {
  const probeFullName = normalizePersonName(`${probe.firstName} ${probe.lastName}`);
  const probeCode = probe.employeeCode?.trim().toUpperCase() ?? null;
  const probeLegacy = probe.legacyCode?.trim().toUpperCase() ?? null;
  const probeEmail = probe.officialEmail?.trim().toLowerCase() ?? null;
  const probePhone = normalizePhoneDigits(probe.personalPhone);

  const matches: DuplicateEmployeeCandidate[] = [];

  for (const row of existing) {
    const signals: string[] = [];
    let score = 0;

    if (probeCode && row.employeeCode.toUpperCase() === probeCode) {
      signals.push("EXACT_EMPLOYEE_CODE");
      score += 100;
    }
    if (probeLegacy && row.legacyCode && row.legacyCode.toUpperCase() === probeLegacy) {
      signals.push("EXACT_LEGACY_CODE");
      score += 85;
    }
    if (probeEmail && row.normalizedOfficialEmail && row.normalizedOfficialEmail === probeEmail) {
      signals.push("OFFICIAL_EMAIL_MATCH");
      score += 75;
    }
    if (probePhone && row.normalizedPhone && row.normalizedPhone === probePhone) {
      signals.push("PHONE_MATCH");
      score += 45;
    }

    const rowName = normalizePersonName(row.displayName);
    if (probeFullName && rowName === probeFullName) {
      if (probe.dateOfBirth && row.dateOfBirth === probe.dateOfBirth) {
        signals.push("NAME_AND_DOB_MATCH");
        score += 70;
      } else {
        signals.push("NAME_MATCH");
        score += 35;
      }
    }

    if (score >= 45) {
      matches.push({
        employeeId: row.employeeId,
        employeeCode: row.employeeCode,
        displayName: row.displayName,
        officialEmail: row.normalizedOfficialEmail,
        branchName: row.branchName,
        status: row.status,
        score: Math.min(score, 100),
        matchedSignals: signals,
      });
    }
  }

  return matches.sort((a, b) => b.score - a.score);
}

const PERIODS_PER_YEAR: Record<PaymentFrequency, bigint> = {
  MONTHLY: 12n,
  BIWEEKLY: 26n,
  WEEKLY: 52n,
};

/**
 * Computes exact minor-unit monetary breakdown using BigInt integer math (never floating-point).
 * Explicitly labels output as configured salary estimate (not payroll calculation).
 */
export function calculateCompensationBreakdownMinor(
  components: readonly SalaryComponentDefinition[],
  currency: string,
  paymentFrequency: PaymentFrequency,
): CompensationBreakdown {
  let earnings = 0n;
  let deductions = 0n;
  let employerContrib = 0n;

  for (const comp of components) {
    if (!/^\d{1,15}$/.test(comp.amountMinor)) {
      throw new Error(`Invalid minor-unit monetary value for component "${comp.key}".`);
    }
    const amt = BigInt(comp.amountMinor);
    if (comp.kind === "EARNING") {
      earnings += amt;
    } else if (comp.kind === "DEDUCTION") {
      deductions += amt;
    } else {
      employerContrib += amt;
    }
  }

  const net = earnings >= deductions ? earnings - deductions : 0n;
  const annualGross = earnings * PERIODS_PER_YEAR[paymentFrequency];

  return {
    currency: currency.toUpperCase(),
    paymentFrequency,
    earningsTotalMinor: earnings.toString(),
    deductionsTotalMinor: deductions.toString(),
    employerContribMinor: employerContrib.toString(),
    estimatedNetMinor: net.toString(),
    estimatedAnnualGrossMinor: annualGross.toString(),
    note: "Configured salary estimate only — payroll runs and statutory deductions belong to Phase 21.",
  };
}

/**
 * Checks whether [nextFrom, nextTo] overlaps any existing effective period (with closed-end boundary check).
 */
export function hasOverlappingCompensationPeriod(
  existingPeriods: ReadonlyArray<{ id: string; effectiveFrom: string; effectiveTo: string | null; status: string }>,
  nextFrom: string,
  nextTo: string | null | undefined,
  ignoreId?: string,
): boolean {
  const newEnd = nextTo ?? "9999-12-31";
  for (const period of existingPeriods) {
    if (ignoreId && period.id === ignoreId) continue;
    if (period.status === "CANCELLED") continue;
    const existingEnd = period.effectiveTo ?? "9999-12-31";
    if (period.effectiveFrom <= newEnd && nextFrom <= existingEnd) {
      return true;
    }
  }
  return false;
}

export function isTeacherEligibleForPublicCmsProfile(input: {
  isTeacher: boolean;
  lifecycleStatus: EmployeeLifecycleStatus;
}): boolean {
  return input.isTeacher && input.lifecycleStatus === "ACTIVE";
}

export const defaultRestrictedHrmsCustomFieldsPolicy = {
  disallowedDefaultKeys: [
    "aadhaar",
    "aadhar",
    "pan_card",
    "ssn",
    "passport_number",
    "bank_account",
    "cvv",
    "card_number",
    "pin",
    "caste",
    "religion",
  ] as const,
  requiresExplicitReviewForSensitive: true,
} as const;
