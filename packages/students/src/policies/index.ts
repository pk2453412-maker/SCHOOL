import {
  billableStudentLifecycleStatuses,
  type AdmissionNumberConfigRecord,
  type DuplicateStudentCandidate,
  type GuardianRelationshipScope,
  type StudentCustomFieldType,
  type StudentLifecycleStatus,
} from "../types/index";

export const ALLOWED_LIFECYCLE_TRANSITIONS: Record<StudentLifecycleStatus, readonly StudentLifecycleStatus[]> = {
  PENDING_ADMISSION: ["ACTIVE", "WITHDRAWN", "ARCHIVED"],
  ACTIVE: ["ON_LEAVE", "INACTIVE", "TRANSFERRED", "WITHDRAWN", "GRADUATED"],
  ON_LEAVE: ["ACTIVE", "INACTIVE", "TRANSFERRED", "WITHDRAWN"],
  INACTIVE: ["ACTIVE", "WITHDRAWN", "ARCHIVED"],
  TRANSFERRED: ["ARCHIVED"],
  WITHDRAWN: ["ACTIVE", "ARCHIVED"],
  GRADUATED: ["ARCHIVED"],
  ARCHIVED: [],
};

export function isValidStudentLifecycleTransition(
  fromStatus: StudentLifecycleStatus,
  toStatus: StudentLifecycleStatus,
): boolean {
  if (fromStatus === toStatus) return true;
  return ALLOWED_LIFECYCLE_TRANSITIONS[fromStatus].includes(toStatus);
}

export function isBillableStudentLifecycleStatus(status: StudentLifecycleStatus): boolean {
  return billableStudentLifecycleStatuses.includes(status);
}

export function formatAdmissionNumber(
  config: Pick<AdmissionNumberConfigRecord, "prefix" | "includeYear" | "sequenceLength" | "separator">,
  sequenceNumber: number,
  admissionYear: number,
): string {
  const cleanPrefix = config.prefix.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "") || "ADM";
  const sep = config.separator ?? "-";
  const seq = String(Math.max(1, Math.trunc(sequenceNumber))).padStart(
    Math.min(Math.max(config.sequenceLength ?? 4, 3), 8),
    "0",
  );
  if (config.includeYear) {
    return `${cleanPrefix}${sep}${admissionYear}${sep}${seq}`;
  }
  return `${cleanPrefix}${sep}${seq}`;
}

export function normalizePersonName(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/[^\p{L}\p{N}\s]/gu, "");
}

export function normalizePhoneDigits(phone: string | null | undefined): string {
  if (!phone) return "";
  return phone.replace(/\D/g, "");
}

export interface DuplicateProbeInput {
  admissionNumber?: string | null;
  legacyStudentIdentifier?: string | null;
  sourceApplicationId?: string | null;
  firstName: string;
  lastName: string;
  dateOfBirth?: string | null;
  guardianPhones?: string[];
}

export interface ExistingDuplicateRecord {
  studentId: string;
  admissionNumber: string;
  legacyStudentIdentifier?: string | null;
  sourceApplicationId?: string | null;
  displayName: string;
  dateOfBirth: string | null;
  branchName: string | null;
  lifecycleStatus: StudentLifecycleStatus;
  guardianPhones: string[];
}

/**
 * Evaluates weighted duplicate signals without automatically merging student profiles.
 */
export function findDuplicateStudentCandidates(
  probe: DuplicateProbeInput,
  existing: ExistingDuplicateRecord[],
): DuplicateStudentCandidate[] {
  const probeFullName = normalizePersonName(`${probe.firstName} ${probe.lastName}`);
  const probeAdmNo = probe.admissionNumber?.trim().toUpperCase() ?? null;
  const probeLegacy = probe.legacyStudentIdentifier?.trim().toUpperCase() ?? null;
  const probePhones = new Set((probe.guardianPhones ?? []).map((p) => normalizePhoneDigits(p)).filter(Boolean));

  const matches: DuplicateStudentCandidate[] = [];

  for (const row of existing) {
    const signals: string[] = [];
    let score = 0;

    if (probeAdmNo && row.admissionNumber.toUpperCase() === probeAdmNo) {
      signals.push("exact_admission_number");
      score = Math.max(score, 1.0);
    }
    if (probeLegacy && row.legacyStudentIdentifier?.toUpperCase() === probeLegacy) {
      signals.push("exact_legacy_identifier");
      score = Math.max(score, 0.96);
    }
    if (probe.sourceApplicationId && row.sourceApplicationId === probe.sourceApplicationId) {
      signals.push("source_application_id");
      score = Math.max(score, 1.0);
    }

    const rowName = normalizePersonName(row.displayName);
    const sameName = Boolean(probeFullName && rowName === probeFullName);
    const sameDob = Boolean(probe.dateOfBirth && row.dateOfBirth && probe.dateOfBirth === row.dateOfBirth);
    const rowPhones = row.guardianPhones.map((p) => normalizePhoneDigits(p)).filter(Boolean);
    const sharedPhone = rowPhones.some((p) => probePhones.has(p));

    if (sameName && sameDob) {
      signals.push("normalized_name_and_dob");
      score = Math.max(score, 0.88);
    } else if (sameName && sharedPhone) {
      signals.push("normalized_name_and_guardian_phone");
      score = Math.max(score, 0.8);
    } else if (sameName) {
      signals.push("normalized_name_only");
      score = Math.max(score, 0.58);
    } else if (sameDob && sharedPhone) {
      signals.push("dob_and_guardian_phone");
      score = Math.max(score, 0.65);
    }

    if (score >= 0.55) {
      matches.push({
        studentId: row.studentId,
        admissionNumber: row.admissionNumber,
        displayName: row.displayName,
        dateOfBirth: row.dateOfBirth,
        branchName: row.branchName,
        lifecycleStatus: row.lifecycleStatus,
        confidenceScore: Number(score.toFixed(2)),
        matchedSignals: signals,
      });
    }
  }

  return matches.sort((a, b) => b.confidenceScore - a.confidenceScore).slice(0, 10);
}

export type GuardianScopeKey =
  | "ACADEMIC"
  | "ATTENDANCE"
  | "FEES"
  | "NOTIFICATIONS"
  | "EMERGENCY"
  | "PICKUP"
  | "PORTAL_LINK";

export function evaluateGuardianRelationshipAccess(
  relationship: GuardianRelationshipScope,
  scope: GuardianScopeKey,
): boolean {
  if (relationship.isRevoked) return false;
  switch (scope) {
    case "ACADEMIC":
      return relationship.canViewAcademic;
    case "ATTENDANCE":
      return relationship.canViewAttendance;
    case "FEES":
      return relationship.canViewFees;
    case "NOTIFICATIONS":
      return relationship.canReceiveNotifications;
    case "EMERGENCY":
      return relationship.isEmergencyContact;
    case "PICKUP":
      return relationship.isAuthorizedPickup;
    case "PORTAL_LINK":
      return relationship.canViewAcademic || relationship.canViewFees || relationship.canReceiveNotifications;
  }
}

export type DbGuardianRelationshipType = "PARENT" | "FATHER" | "MOTHER" | "LEGAL_GUARDIAN" | "OTHER";

export function normalizeGuardianRelationshipType(raw: string | null | undefined): DbGuardianRelationshipType {
  const clean = (raw ?? "PARENT").trim().toUpperCase().replace(/[\s-]+/g, "_");
  if (clean === "FATHER") return "FATHER";
  if (clean === "MOTHER") return "MOTHER";
  if (clean === "PARENT") return "PARENT";
  if (clean === "LEGAL_GUARDIAN" || clean === "GUARDIAN") return "LEGAL_GUARDIAN";
  return "OTHER";
}

/**
 * Prevents spreadsheet CSV/Excel formula injection (=, +, -, @, tab, CR) while keeping values readable.
 */
export function sanitizeSpreadsheetCell(raw: string | number | boolean | null | undefined): string {
  if (raw === null || raw === undefined) return "";
  const str = String(raw);
  if (!str) return "";
  if (/^[=+\-@\t\r]/.test(str)) {
    return `'${str}`;
  }
  return str;
}

export function validateCustomFieldValue(
  definition: {
    fieldKey: string;
    fieldType: StudentCustomFieldType;
    isRequired: boolean;
    allowedOptions: string[];
  },
  rawValue: unknown,
): { ok: true; normalized: unknown } | { ok: false; error: string } {
  if (rawValue === null || rawValue === undefined || rawValue === "") {
    if (definition.isRequired) {
      return { ok: false, error: `Field "${definition.fieldKey}" is required.` };
    }
    return { ok: true, normalized: null };
  }

  switch (definition.fieldType) {
    case "TEXT": {
      if (typeof rawValue !== "string") return { ok: false, error: `Field "${definition.fieldKey}" must be text.` };
      if (rawValue.length > 500) return { ok: false, error: `Field "${definition.fieldKey}" exceeds 500 characters.` };
      return { ok: true, normalized: rawValue.trim() };
    }
    case "NUMBER": {
      const n = typeof rawValue === "number" ? rawValue : Number(rawValue);
      if (!Number.isFinite(n)) return { ok: false, error: `Field "${definition.fieldKey}" must be numeric.` };
      return { ok: true, normalized: n };
    }
    case "DATE": {
      if (typeof rawValue !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(rawValue.trim())) {
        return { ok: false, error: `Field "${definition.fieldKey}" must use YYYY-MM-DD date format.` };
      }
      return { ok: true, normalized: rawValue.trim() };
    }
    case "BOOLEAN": {
      if (typeof rawValue === "boolean") return { ok: true, normalized: rawValue };
      if (rawValue === "true" || rawValue === "false") return { ok: true, normalized: rawValue === "true" };
      return { ok: false, error: `Field "${definition.fieldKey}" must be true or false.` };
    }
    case "SELECT": {
      const val = String(rawValue).trim();
      if (!definition.allowedOptions.includes(val)) {
        return { ok: false, error: `Field "${definition.fieldKey}" contains an unapproved option.` };
      }
      return { ok: true, normalized: val };
    }
    case "MULTI_SELECT": {
      if (!Array.isArray(rawValue)) return { ok: false, error: `Field "${definition.fieldKey}" must be an array.` };
      const cleaned = rawValue.map((v) => String(v).trim());
      if (cleaned.some((item) => !definition.allowedOptions.includes(item))) {
        return { ok: false, error: `Field "${definition.fieldKey}" contains unapproved options.` };
      }
      return { ok: true, normalized: [...new Set(cleaned)] };
    }
  }
}

export const defaultRestrictedCustomFieldsPolicy = {
  disallowedDefaultKeys: ["aadhaar", "aadhar", "ssn", "caste", "religion", "passport_number", "tax_id"] as const,
  requiresExplicitReviewForSensitive: true,
} as const;
