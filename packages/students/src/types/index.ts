export const studentLifecycleStatuses = [
  "PENDING_ADMISSION",
  "ACTIVE",
  "INACTIVE",
  "ON_LEAVE",
  "WITHDRAWN",
  "TRANSFERRED",
  "GRADUATED",
  "ARCHIVED",
] as const;
export type StudentLifecycleStatus = (typeof studentLifecycleStatuses)[number];

export const billableStudentLifecycleStatuses: readonly StudentLifecycleStatus[] = [
  "ACTIVE",
  "ON_LEAVE",
  "PENDING_ADMISSION",
] as const;

export const studentEnrollmentStatuses = [
  "ACTIVE",
  "PENDING_PLACEMENT",
  "COMPLETED",
  "PROMOTED",
  "RETAINED",
  "TRANSFERRED",
  "WITHDRAWN",
  "GRADUATED",
  "CANCELLED",
] as const;
export type StudentEnrollmentStatus = (typeof studentEnrollmentStatuses)[number];

export const studentAdmissionSources = [
  "WALK_IN",
  "ONLINE_APPLICATION",
  "BULK_IMPORT",
  "BRANCH_TRANSFER",
] as const;
export type StudentAdmissionSource = (typeof studentAdmissionSources)[number];

export const studentDocumentCategories = [
  "PROFILE_PHOTO",
  "BIRTH_CERTIFICATE",
  "REPORT_CARD",
  "TRANSFER_CERTIFICATE",
  "IDENTITY",
  "PREVIOUS_EDUCATION",
  "CERTIFICATE",
  "OTHER",
] as const;
export type StudentDocumentCategory = (typeof studentDocumentCategories)[number];

export const studentDocumentVerificationStatuses = [
  "PENDING",
  "VERIFIED",
  "REJECTED",
  "EXPIRED",
  "NOT_REQUIRED",
] as const;
export type StudentDocumentVerificationStatus = (typeof studentDocumentVerificationStatuses)[number];

export const studentIdCardStatuses = ["ACTIVE", "EXPIRED", "REVOKED"] as const;
export type StudentIdCardStatus = (typeof studentIdCardStatuses)[number];

export const certificateTypes = [
  "BONAFIDE",
  "TRANSFER",
  "SCHOOL_LEAVING",
  "ENROLLMENT_CONFIRMATION",
  "CHARACTER",
  "STUDY",
] as const;
export type CertificateType = (typeof certificateTypes)[number];

export const certificateStatuses = ["DRAFT", "APPROVED", "ISSUED", "CANCELLED", "SUPERSEDED"] as const;
export type CertificateStatus = (typeof certificateStatuses)[number];

export const studentTransferTypes = [
  "INTERNAL_BRANCH",
  "EXTERNAL_TRANSFER",
  "WITHDRAWAL",
  "GRADUATION",
] as const;
export type StudentTransferType = (typeof studentTransferTypes)[number];

export const studentImportStatuses = [
  "UPLOADED",
  "VALIDATED",
  "PROCESSING",
  "COMPLETED",
  "COMPLETED_WITH_ERRORS",
  "FAILED",
  "CANCELLED",
] as const;
export type StudentImportStatus = (typeof studentImportStatuses)[number];

export const studentCustomFieldTypes = [
  "TEXT",
  "NUMBER",
  "DATE",
  "SELECT",
  "MULTI_SELECT",
  "BOOLEAN",
] as const;
export type StudentCustomFieldType = (typeof studentCustomFieldTypes)[number];

export interface AdmissionNumberConfigRecord {
  id: string;
  schoolId: string;
  prefix: string;
  includeYear: boolean;
  sequenceLength: number;
  startingNumber: number;
  separator: string;
}

export interface StudentSummaryRecord {
  id: string;
  schoolId: string;
  admissionNumber: string;
  firstName: string;
  middleName: string | null;
  lastName: string;
  preferredName: string | null;
  displayName: string;
  dateOfBirth: string | null;
  gender: string | null;
  photoAssetId: string | null;
  admissionDate: string;
  lifecycleStatus: StudentLifecycleStatus;
  primaryBranchId: string | null;
  branchName: string | null;
  branchCode: string | null;
  currentClassName: string | null;
  currentSectionName: string | null;
  currentRollNumber: string | null;
  enrollmentStatus: StudentEnrollmentStatus | null;
  primaryGuardianName: string | null;
  missingRequiredDocsCount: number;
}

export interface GuardianRelationshipScope {
  relationshipType: string;
  isPrimaryContact: boolean;
  isEmergencyContact: boolean;
  isAuthorizedPickup: boolean;
  canViewAcademic: boolean;
  canViewAttendance: boolean;
  canViewFees: boolean;
  canReceiveNotifications: boolean;
  isRevoked: boolean;
}

export interface DuplicateStudentCandidate {
  studentId: string;
  admissionNumber: string;
  displayName: string;
  dateOfBirth: string | null;
  branchName: string | null;
  lifecycleStatus: StudentLifecycleStatus;
  confidenceScore: number;
  matchedSignals: string[];
}

export interface StudentCapacitySnapshot {
  limit: number | null;
  activeCount: number;
  reservedCount: number;
  availableCount: number | null;
  isAtLimit: boolean;
  countedStatuses: readonly StudentLifecycleStatus[];
  overriddenLimit?: number | null;
}

export interface StudentIdCardTemplateConfig {
  id: string;
  name: string;
  orientation: "PORTRAIT" | "LANDSCAPE";
  widthMm: number;
  heightMm: number;
  primaryColorHex: string;
  accentColorHex: string;
  headerText: string;
  footerText: string;
  visibleFields: string[];
  includeQrCode: boolean;
}

export interface StudentCertificateSnapshot {
  certificateNumber: string;
  certificateType: CertificateType;
  schoolName: string;
  schoolCode: string;
  branchName: string | null;
  studentName: string;
  admissionNumber: string;
  dateOfBirth: string | null;
  academicSessionName: string | null;
  className: string | null;
  sectionName: string | null;
  guardianPrimaryName: string | null;
  admissionDate: string;
  issuedAt: string;
  signatoryTitle: string;
  signatoryName: string | null;
  remarks: string | null;
  bodyText: string;
}

export const PHASE19_CLASS_PLACEMENT_CONTRACT = {
  version: "1.0.0",
  ownsStudentIdentity: false,
  ownsEnrollmentsTable: "student_enrollments",
  futureModulePhase: 19,
  supportsPendingPlacement: true,
  placementKeyFields: ["schoolId", "branchId", "academicSessionId", "gradeClass", "sectionName", "rollNumber"] as const,
} as const;
