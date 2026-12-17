import type {
  CertificateType,
  DocumentFontPresetKey,
  StudentCertificateDesignConfig,
  StudentIdCardDesignConfig,
} from "@arclivo/students/studio";

export interface StudioPermissions {
  canGenerateIdCard: boolean;
  canIssueCertificate: boolean;
  canApproveCertificate: boolean;
  canManageSettings: boolean;
  canManageDocuments: boolean;
}

export interface StudioSchoolBranding {
  schoolId: string;
  schoolName: string;
  legalName: string | null;
  schoolCode: string;
  educationBoard: string | null;
  affiliationNumber: string | null;
  address: string | null;
  phone: string | null;
  email: string | null;
  primaryColorHex: string;
  secondaryColorHex: string;
  accentColorHex: string;
  signatoryName: string;
  signatoryTitle: string;
  hasLogo: boolean;
  logoDataUri: string | null;
  hasSignature: boolean;
  signatureDataUri: string | null;
  hasSeal: boolean;
  sealDataUri: string | null;
  defaultIdCardTemplateId: string | null;
  defaultCertificateTemplates: Record<string, string>;
}

export interface StudioBranchOption {
  id: string;
  name: string;
  code: string;
  isMain: boolean;
}

export interface StudioAcademicSessionOption {
  id: string;
  name: string;
  isCurrent: boolean;
  startDate: string;
  endDate: string;
}

export interface StudioStudentRecord {
  id: string;
  admissionNumber: string;
  fullName: string;
  rollNumber: string | null;
  className: string | null;
  sectionName: string | null;
  branchId: string;
  branchName: string;
  academicSessionId: string | null;
  academicSessionName: string | null;
  lifecycleStatus: string;
  hasActiveEnrollment: boolean;
  hasPhoto: boolean;
  photoAssetId: string | null;
  admissionDate: string | null;
  dateOfBirth: string | null;
  guardianPrimaryName: string | null;
  latestIdCardId: string | null;
  latestIdCardNumber: string | null;
  latestIdCardStatus: string | null;
}

export interface SavedIdCardTemplateItem {
  id: string;
  name: string;
  orientation: "PORTRAIT" | "LANDSCAPE";
  config: Record<string, unknown>;
  version: number;
  isDefault: boolean;
  updatedAt: string;
}

export interface SavedCertificateTemplateItem {
  id: string;
  certificateType: string;
  name: string;
  headerTitle: string;
  bodyTemplate: string;
  signatoryName: string;
  signatoryTitle: string;
  config: Record<string, unknown>;
  version: number;
  isDefault: boolean;
  isReviewed: boolean;
  updatedAt: string;
}

export interface IdCardHistoryRecord {
  id: string;
  studentId: string;
  studentName: string;
  admissionNumber: string;
  branchName: string | null;
  cardNumber: string;
  status: string;
  templateId: string | null;
  templateName: string;
  templateVersion: number;
  qrReferenceCode: string;
  pdfFileAssetId: string | null;
  pngFileAssetId: string | null;
  issuedAt: string;
  expiresAt: string | null;
  revokedReason: string | null;
  issuedByName: string | null;
}

export interface CertificateHistoryRecord {
  id: string;
  studentId: string;
  studentName: string;
  admissionNumber: string;
  certificateType: CertificateType | string;
  certificateNumber: string;
  status: string;
  templateId: string | null;
  templateVersion: number;
  qrReferenceCode: string | null;
  pdfFileAssetId: string | null;
  pngFileAssetId: string | null;
  issuedDate: string | null;
  signatoryName: string | null;
  signatoryTitle: string;
  remarks: string | null;
  cancellationReason: string | null;
  snapshot: Record<string, unknown>;
  approvedByName: string | null;
  issuedByName: string | null;
  createdAt: string;
}

export interface StudioContextPayload {
  permissions: StudioPermissions;
  branding: StudioSchoolBranding;
  branches: StudioBranchOption[];
  academicSessions: StudioAcademicSessionOption[];
  classes: string[];
  sections: string[];
  students: StudioStudentRecord[];
  idCardTemplates: SavedIdCardTemplateItem[];
  certificateTemplates: SavedCertificateTemplateItem[];
  idCardHistory: IdCardHistoryRecord[];
  certificateHistory: CertificateHistoryRecord[];
  stats: {
    totalStudents: number;
    studentsWithPhoto: number;
    activeIdCards: number;
    revokedOrReplacedCards: number;
    draftCertificates: number;
    approvedCertificates: number;
    issuedCertificates: number;
    customTemplates: number;
  };
}

export type PreviewZoomMode = "fit" | "actual" | number;

export const FONT_PRESET_OPTIONS: Array<{
  key: DocumentFontPresetKey;
  label: string;
  subtitle: string;
}> = [
  { key: "inter", label: "Inter", subtitle: "Crisp modern sans-serif" },
  { key: "manrope", label: "Manrope", subtitle: "Geometric institutional sans" },
  { key: "dm-sans", label: "DM Sans", subtitle: "Friendly clean geometric" },
  { key: "playfair-display", label: "Playfair Display", subtitle: "High-contrast formal serif" },
  { key: "libre-baskerville", label: "Libre Baskerville", subtitle: "Traditional academic serif" },
  { key: "noto-sans-devanagari", label: "Noto Sans Devanagari", subtitle: "Hindi & bilingual typography" },
];

export function extractDesignFromSavedIdCardTemplate(
  item: SavedIdCardTemplateItem,
): Partial<StudentIdCardDesignConfig> {
  const cfg = item.config ?? {};
  const nested =
    cfg.design && typeof cfg.design === "object"
      ? (cfg.design as Partial<StudentIdCardDesignConfig>)
      : {};
  return {
    ...nested,
    orientation: item.orientation,
    ...(typeof cfg.primaryColorHex === "string" ? { primaryColorHex: cfg.primaryColorHex } : {}),
    ...(typeof cfg.accentColorHex === "string" ? { accentColorHex: cfg.accentColorHex } : {}),
    ...(typeof cfg.headerText === "string" ? { headerText: cfg.headerText } : {}),
    ...(typeof cfg.footerText === "string" ? { footerText: cfg.footerText } : {}),
    ...(typeof cfg.includeQrCode === "boolean" ? { includeQrCode: cfg.includeQrCode } : {}),
    ...(typeof cfg.widthMm === "number" ? { widthMm: cfg.widthMm } : {}),
    ...(typeof cfg.heightMm === "number" ? { heightMm: cfg.heightMm } : {}),
  };
}

export function extractDesignFromSavedCertTemplate(
  item: SavedCertificateTemplateItem,
): {
  design: Partial<StudentCertificateDesignConfig>;
  introText: string | null;
  closingText: string | null;
} {
  const cfg = item.config ?? {};
  const nested =
    cfg.design && typeof cfg.design === "object"
      ? (cfg.design as Partial<StudentCertificateDesignConfig>)
      : {};
  return {
    design: nested,
    introText: typeof cfg.introText === "string" ? cfg.introText : null,
    closingText: typeof cfg.closingText === "string" ? cfg.closingText : null,
  };
}
