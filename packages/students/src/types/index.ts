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
  "ACHIEVEMENT",
  "PARTICIPATION",
  "ACADEMIC_EXCELLENCE",
  "SPORTS_ACHIEVEMENT",
  "ATTENDANCE",
  "COURSE_COMPLETION",
  "MERIT",
  "APPRECIATION",
  "CONDUCT",
  "CUSTOM",
] as const;
export type CertificateType = (typeof certificateTypes)[number];

export const documentFontPresets = [
  "inter",
  "manrope",
  "dm-sans",
  "playfair-display",
  "libre-baskerville",
  "noto-sans-devanagari",
] as const;
export type DocumentFontPresetKey = (typeof documentFontPresets)[number];

export const idCardTemplateKeys = [
  "classic-academic",
  "modern-cobalt",
  "navy-gold",
  "minimal-white",
  "heritage-burgundy",
  "emerald-academy",
  "primary-creative",
  "international-school",
  "executive-horizontal",
  "modern-geometric",
] as const;
export type IdCardTemplateKey = (typeof idCardTemplateKeys)[number];

export const certificateTemplateKeys = [
  "royal-academic",
  "classic-institutional",
  "modern-minimal",
  "navy-gold",
  "emerald-heritage",
  "formal-letterhead",
  "contemporary-achievement",
  "sports-excellence",
  "creative-participation",
  "elegant-serif",
  "academic-merit",
  "traditional-ornamental",
] as const;
export type CertificateTemplateKey = (typeof certificateTemplateKeys)[number];

export const idCardVisibleFields = [
  "photo",
  "admissionNumber",
  "rollNumber",
  "classSection",
  "academicSession",
  "branchName",
  "validity",
  "schoolContact",
  "signature",
  "qrCode",
] as const;
export type IdCardVisibleField = (typeof idCardVisibleFields)[number];

export const idCardPhotoShapes = ["circle", "square", "rounded", "rect"] as const;
export type IdCardPhotoShape = (typeof idCardPhotoShapes)[number];

export const certificatePaperFormats = [
  "A4_PORTRAIT",
  "A4_LANDSCAPE",
  "A5_PORTRAIT",
  "A5_LANDSCAPE",
  "CUSTOM",
] as const;
export type CertificatePaperFormat = (typeof certificatePaperFormats)[number];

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

export interface StudentIdCardPhotoConfig {
  shape: IdCardPhotoShape;
  position: "left" | "center" | "right";
  zoom: number;
  offsetX: number;
  offsetY: number;
}

export interface StudentIdCardDesignConfig {
  templateKey: IdCardTemplateKey;
  orientation: "PORTRAIT" | "LANDSCAPE";
  widthMm: number;
  heightMm: number;
  sides: "FRONT_ONLY" | "BACK_ONLY" | "FRONT_AND_BACK";
  primaryColorHex: string;
  secondaryColorHex: string;
  accentColorHex: string;
  backgroundColorHex: string;
  textColorHex: string;
  mutedTextColorHex: string;
  fontFamily: DocumentFontPresetKey;
  fontWeight: "400" | "600" | "700";
  fontScale: number;
  textAlign: "left" | "center" | "right";
  borderStyle: "none" | "thin" | "double" | "accent-bar" | "rounded";
  decorativeShapes: boolean;
  spacingScale: number;
  logoPosition: "top-left" | "top-center" | "top-right";
  photoConfig: StudentIdCardPhotoConfig;
  signaturePosition: "bottom-left" | "bottom-right" | "back-bottom-left" | "back-bottom-right";
  qrPosition: "front-bottom-right" | "back-bottom-right" | "back-center" | "back-top-right";
  headerText: string;
  footerText: string;
  backInstructions: string;
  validityLabel: string;
  visibleFields: IdCardVisibleField[];
  includeQrCode: boolean;
  showDraftWatermark?: boolean;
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
  design?: Partial<StudentIdCardDesignConfig>;
}

export interface StudentCertificateDesignConfig {
  templateKey: CertificateTemplateKey;
  paperFormat: CertificatePaperFormat;
  widthMm: number;
  heightMm: number;
  marginMm: number;
  primaryColorHex: string;
  secondaryColorHex: string;
  accentColorHex: string;
  backgroundColorHex: string;
  textColorHex: string;
  headingFontFamily: DocumentFontPresetKey;
  fontFamily: DocumentFontPresetKey;
  fontScale: number;
  textAlign: "left" | "center";
  borderStyle: "ornate" | "double" | "classic" | "minimal" | "none";
  showWatermark: boolean;
  showSeal: boolean;
  showQrCode: boolean;
  showLogo: boolean;
  showSignature: boolean;
  logoPosition: "top-center" | "top-left" | "top-right";
  signatoryPosition: "bottom-right" | "bottom-center" | "bottom-left";
  qrPosition: "bottom-left" | "bottom-right";
}

export interface StudentCertificateContentFields {
  title: string;
  introText: string;
  bodyText: string;
  achievement: string | null;
  eventName: string | null;
  eventDate: string | null;
  purpose: string | null;
  closingText: string | null;
  remarks: string | null;
}

export interface StudentCertificateSnapshot {
  certificateNumber: string;
  certificateType: CertificateType;
  schoolName: string;
  schoolLegalName?: string | null;
  schoolCode: string;
  schoolAddress?: string | null;
  schoolPhone?: string | null;
  schoolEmail?: string | null;
  educationBoard?: string | null;
  affiliationNumber?: string | null;
  branchName: string | null;
  studentName: string;
  admissionNumber: string;
  rollNumber?: string | null;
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
  title?: string;
  introText?: string | null;
  achievement?: string | null;
  eventName?: string | null;
  eventDate?: string | null;
  purpose?: string | null;
  closingText?: string | null;
  qrVerifyUrl?: string | null;
  qrShortCode?: string | null;
  templateKey?: CertificateTemplateKey;
  templateVersion?: number;
  design?: Partial<StudentCertificateDesignConfig>;
  isDraftWatermark?: boolean;
}

export const PHASE19_CLASS_PLACEMENT_CONTRACT = {
  version: "1.0.0",
  ownsStudentIdentity: false,
  ownsEnrollmentsTable: "student_enrollments",
  futureModulePhase: 19,
  supportsPendingPlacement: true,
  placementKeyFields: ["schoolId", "branchId", "academicSessionId", "gradeClass", "sectionName", "rollNumber"] as const,
} as const;
