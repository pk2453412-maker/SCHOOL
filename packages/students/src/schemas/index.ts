import { z } from "zod";
import {
  certificatePaperFormats,
  certificateStatuses,
  certificateTemplateKeys,
  certificateTypes,
  documentFontPresets,
  idCardPhotoShapes,
  idCardTemplateKeys,
  idCardVisibleFields,
  studentAdmissionSources,
  studentCustomFieldTypes,
  studentDocumentCategories,
  studentDocumentVerificationStatuses,
  studentEnrollmentStatuses,
  studentLifecycleStatuses,
  studentTransferTypes,
} from "../types/index";

const isoDateRegex = /^\d{4}-\d{2}-\d{2}$/;
const hexColorRegex = /^#[0-9a-fA-F]{6}$/;

export const admissionNumberConfigSchema = z
  .object({
    prefix: z
      .string()
      .trim()
      .min(1)
      .max(16)
      .regex(/^[A-Z0-9_-]+$/i, "Use alphanumeric, underscore, or hyphen characters"),
    includeYear: z.boolean().default(true),
    sequenceLength: z.number().int().min(3).max(8).default(4),
    startingNumber: z.number().int().min(1).max(999999).default(1),
    separator: z.enum(["-", "/", ""]).default("-"),
  })
  .strict();

export const studentPersonalInfoSchema = z
  .object({
    firstName: z.string().trim().min(1).max(80),
    middleName: z.string().trim().max(80).nullable().optional(),
    lastName: z.string().trim().min(1).max(80),
    preferredName: z.string().trim().max(80).nullable().optional(),
    dateOfBirth: z
      .string()
      .regex(isoDateRegex, "Date of birth must be YYYY-MM-DD")
      .nullable()
      .optional(),
    gender: z
      .enum(["FEMALE", "MALE", "NON_BINARY", "PREFER_NOT_TO_SAY", "UNSPECIFIED"])
      .default("UNSPECIFIED"),
    bloodGroup: z.string().trim().max(12).nullable().optional(),
    medicalAlertSummary: z.string().trim().max(500).nullable().optional(),
    allergiesSummary: z.string().trim().max(500).nullable().optional(),
    dietaryNotes: z.string().trim().max(300).nullable().optional(),
    nationality: z.string().trim().max(64).nullable().optional(),
    languagesSpoken: z.array(z.string().trim().max(40)).max(6).default([]),
    photoAssetId: z.uuid().nullable().optional(),
  })
  .strict();

export const guardianInputSchema = z
  .object({
    existingGuardianId: z.uuid().optional(),
    fullName: z.string().trim().min(2).max(120),
    relationshipType: z.string().trim().min(2).max(40),
    phoneE164: z
      .string()
      .trim()
      .min(7)
      .max(24)
      .regex(/^[+\d\s()-]{7,24}$/, "Invalid phone format")
      .nullable()
      .optional(),
    email: z.string().trim().email().max(160).nullable().optional(),
    preferredChannel: z.enum(["EMAIL", "IN_APP", "PHONE"]).default("EMAIL"),
    occupation: z.string().trim().max(80).nullable().optional(),
    isPrimaryContact: z.boolean().default(false),
    isEmergencyContact: z.boolean().default(true),
    isAuthorizedPickup: z.boolean().default(false),
    canViewAcademic: z.boolean().default(true),
    canViewAttendance: z.boolean().default(true),
    canViewFees: z.boolean().default(false),
    canViewDocuments: z.boolean().default(false),
    canReceiveNotifications: z.boolean().default(true),
  })
  .strict();

export const studentAddressInputSchema = z
  .object({
    addressType: z.enum(["RESIDENTIAL", "CORRESPONDENCE"]).default("RESIDENTIAL"),
    line1: z.string().trim().min(2).max(160),
    line2: z.string().trim().max(160).nullable().optional(),
    city: z.string().trim().min(1).max(80),
    stateProvince: z.string().trim().min(1).max(80),
    postalCode: z.string().trim().min(2).max(24),
    countryCode: z.string().trim().min(2).max(4).default("US"),
  })
  .strict();

export const previousEducationInputSchema = z
  .object({
    schoolName: z.string().trim().min(2).max(160),
    boardOrDistrict: z.string().trim().max(100).nullable().optional(),
    previousClass: z.string().trim().min(1).max(60),
    academicSessionLabel: z.string().trim().min(4).max(32),
    transferCertificateNumber: z.string().trim().max(64).nullable().optional(),
  })
  .strict();

export const admissionWizardSchema = z
  .object({
    admission: z
      .object({
        admissionDate: z.string().regex(isoDateRegex, "Admission date must be YYYY-MM-DD"),
        branchId: z.uuid(),
        academicSessionId: z.uuid(),
        intendedClass: z.string().trim().min(1).max(60),
        intendedSection: z.string().trim().max(40).nullable().optional(),
        admissionCategory: z.string().trim().max(40).default("GENERAL"),
        admissionSource: z.enum(studentAdmissionSources).default("WALK_IN"),
        manualAdmissionNumber: z
          .string()
          .trim()
          .min(3)
          .max(40)
          .regex(/^[A-Z0-9/_-]+$/i)
          .nullable()
          .optional(),
        legacyStudentIdentifier: z.string().trim().max(64).nullable().optional(),
        notes: z.string().trim().max(500).nullable().optional(),
      })
      .strict(),
    student: studentPersonalInfoSchema,
    guardians: z
      .array(guardianInputSchema)
      .min(1, "At least one authorized parent or guardian is required")
      .max(5),
    addresses: z.array(studentAddressInputSchema).max(2).default([]),
    previousEducation: z.array(previousEducationInputSchema).max(3).default([]),
    documents: z
      .array(
        z
          .object({
            category: z.enum(studentDocumentCategories),
            title: z.string().trim().min(2).max(120),
            fileAssetId: z.uuid().optional(),
            storageKey: z.string().trim().max(260).optional(),
            mimeType: z.string().trim().max(80).default("application/pdf"),
            fileSizeBytes: z
              .number()
              .int()
              .min(1)
              .max(15 * 1024 * 1024)
              .default(1024),
          })
          .strict(),
      )
      .max(10)
      .default([]),
    enrollment: z
      .object({
        assignPlacementNow: z.boolean().default(true),
        className: z.string().trim().max(60).nullable().optional(),
        sectionName: z.string().trim().max(40).nullable().optional(),
        rollNumber: z.string().trim().max(24).nullable().optional(),
        autoAssignRollNumber: z.boolean().default(false),
      })
      .strict(),
    confirmDuplicateOverride: z.boolean().default(false),
    duplicateOverrideReason: z.string().trim().max(240).nullable().optional(),
  })
  .strict();

export const convertApplicationSchema = z
  .object({
    branchId: z.uuid(),
    academicSessionId: z.uuid(),
    intendedClass: z.string().trim().min(1).max(60),
    intendedSection: z.string().trim().max(40).nullable().optional(),
    assignPlacementNow: z.boolean().default(true),
    rollNumber: z.string().trim().max(24).nullable().optional(),
    autoAssignRollNumber: z.boolean().default(false),
    manualAdmissionNumber: z
      .string()
      .trim()
      .min(3)
      .max(40)
      .regex(/^[A-Z0-9/_-]+$/i)
      .nullable()
      .optional(),
    confirmDuplicateOverride: z.boolean().default(false),
    duplicateOverrideReason: z.string().trim().max(240).nullable().optional(),
    approvalNote: z.string().trim().max(400).nullable().optional(),
  })
  .strict();

export const studentUpdateSchema = z
  .object({
    firstName: z.string().trim().min(1).max(80).optional(),
    middleName: z.string().trim().max(80).nullable().optional(),
    lastName: z.string().trim().min(1).max(80).optional(),
    preferredName: z.string().trim().max(80).nullable().optional(),
    dateOfBirth: z.string().regex(isoDateRegex).nullable().optional(),
    gender: z.enum(["FEMALE", "MALE", "NON_BINARY", "PREFER_NOT_TO_SAY", "UNSPECIFIED"]).optional(),
    bloodGroup: z.string().trim().max(12).nullable().optional(),
    medicalAlertSummary: z.string().trim().max(500).nullable().optional(),
    allergiesSummary: z.string().trim().max(500).nullable().optional(),
    dietaryNotes: z.string().trim().max(300).nullable().optional(),
    nationality: z.string().trim().max(64).nullable().optional(),
    languagesSpoken: z.array(z.string().trim().max(40)).max(6).optional(),
    addresses: z.array(studentAddressInputSchema).max(2).optional(),
  })
  .strict();

export const studentLifecycleTransitionSchema = z
  .object({
    targetStatus: z.enum(studentLifecycleStatuses),
    effectiveDate: z.string().regex(isoDateRegex),
    reason: z.string().trim().min(3).max(400),
    notes: z.string().trim().max(500).nullable().optional(),
  })
  .strict();

export const studentListFilterSchema = z
  .object({
    search: z.string().trim().max(80).optional(),
    branchId: z.uuid().optional(),
    academicSessionId: z.uuid().optional(),
    className: z.string().trim().max(60).optional(),
    sectionName: z.string().trim().max(40).optional(),
    lifecycleStatus: z.enum(studentLifecycleStatuses).optional(),
    admittedFrom: z.string().regex(isoDateRegex).optional(),
    admittedTo: z.string().regex(isoDateRegex).optional(),
    sortBy: z
      .enum(["admissionNumber", "name", "admissionDate", "status", "className"])
      .default("admissionDate"),
    sortOrder: z.enum(["asc", "desc"]).default("desc"),
    page: z.coerce.number().int().min(0).max(1000).default(0),
    pageSize: z.coerce.number().int().min(1).max(100).default(25),
  })
  .strict();

export const studentGuardianLinkSchema = guardianInputSchema.extend({
  studentId: z.uuid(),
});

export const studentGuardianPermissionUpdateSchema = z
  .object({
    relationshipType: z.string().trim().min(2).max(40).optional(),
    isPrimaryContact: z.boolean().optional(),
    isEmergencyContact: z.boolean().optional(),
    isAuthorizedPickup: z.boolean().optional(),
    canViewAcademic: z.boolean().optional(),
    canViewAttendance: z.boolean().optional(),
    canViewFees: z.boolean().optional(),
    canViewDocuments: z.boolean().optional(),
    canReceiveNotifications: z.boolean().optional(),
    isRevoked: z.boolean().optional(),
    revocationReason: z.string().trim().max(240).nullable().optional(),
  })
  .strict();

export const siblingLinkSchema = z
  .object({
    relatedStudentId: z.uuid(),
    relationshipLabel: z
      .enum(["SIBLING", "TWIN", "STEP_SIBLING", "HALF_SIBLING"])
      .default("SIBLING"),
    verifiedViaGuardianId: z.uuid().nullable().optional(),
    notes: z.string().trim().max(200).nullable().optional(),
  })
  .strict();

export const studentEnrollmentInputSchema = z
  .object({
    branchId: z.uuid(),
    academicSessionId: z.uuid(),
    className: z.string().trim().max(60).nullable().optional(),
    sectionName: z.string().trim().max(40).nullable().optional(),
    rollNumber: z.string().trim().max(24).nullable().optional(),
    autoAssignRollNumber: z.boolean().default(false),
    enrollmentDate: z.string().regex(isoDateRegex).optional(),
    enrollmentStatus: z.enum(studentEnrollmentStatuses).default("ACTIVE"),
    rollNumberScope: z.enum(["CLASS", "SECTION"]).default("SECTION"),
    reason: z.string().trim().max(240).optional(),
  })
  .strict();

export const studentDocumentVerifySchema = z
  .object({
    verificationStatus: z.enum(studentDocumentVerificationStatuses),
    verificationNotes: z.string().trim().max(300).nullable().optional(),
    rejectionReason: z.string().trim().max(300).nullable().optional(),
    expiresAt: z.string().regex(isoDateRegex).nullable().optional(),
  })
  .strict();

export const idCardPhotoConfigSchema = z
  .object({
    shape: z.enum(idCardPhotoShapes).default("rounded"),
    position: z.enum(["left", "center", "right"]).default("left"),
    zoom: z.number().min(1).max(2.2).default(1),
    offsetX: z.number().min(-0.5).max(0.5).default(0),
    offsetY: z.number().min(-0.5).max(0.5).default(0),
  })
  .strict();

export const idCardDesignConfigSchema = z
  .object({
    templateKey: z.enum(idCardTemplateKeys).default("classic-academic"),
    orientation: z.enum(["PORTRAIT", "LANDSCAPE"]).default("PORTRAIT"),
    widthMm: z.number().min(45).max(140).default(53.98),
    heightMm: z.number().min(45).max(140).default(85.6),
    sides: z.enum(["FRONT_ONLY", "BACK_ONLY", "FRONT_AND_BACK"]).default("FRONT_AND_BACK"),
    primaryColorHex: z.string().regex(hexColorRegex).default("#172554"),
    secondaryColorHex: z.string().regex(hexColorRegex).default("#3156D8"),
    accentColorHex: z.string().regex(hexColorRegex).default("#D4A853"),
    backgroundColorHex: z.string().regex(hexColorRegex).default("#FFFFFF"),
    textColorHex: z.string().regex(hexColorRegex).default("#0F172A"),
    mutedTextColorHex: z.string().regex(hexColorRegex).default("#475569"),
    fontFamily: z.enum(documentFontPresets).default("inter"),
    fontWeight: z.enum(["400", "600", "700"]).default("600"),
    fontScale: z.number().min(0.85).max(1.2).default(1),
    textAlign: z.enum(["left", "center", "right"]).default("left"),
    borderStyle: z.enum(["none", "thin", "double", "accent-bar", "rounded"]).default("rounded"),
    decorativeShapes: z.boolean().default(true),
    spacingScale: z.number().min(0.85).max(1.15).default(1),
    logoPosition: z.enum(["top-left", "top-center", "top-right"]).default("top-left"),
    photoConfig: idCardPhotoConfigSchema.default({
      shape: "rounded",
      position: "left",
      zoom: 1,
      offsetX: 0,
      offsetY: 0,
    }),
    signaturePosition: z
      .enum(["bottom-left", "bottom-right", "back-bottom-left", "back-bottom-right"])
      .default("back-bottom-right"),
    qrPosition: z
      .enum(["front-bottom-right", "back-bottom-right", "back-center", "back-top-right"])
      .default("back-bottom-right"),
    headerText: z.string().trim().min(2).max(120).default("STUDENT IDENTITY CARD"),
    footerText: z
      .string()
      .trim()
      .max(160)
      .default("Property of Issuing School. Return to school office if found."),
    backInstructions: z
      .string()
      .trim()
      .max(260)
      .default("This card remains the property of the issuing school. If found, please return immediately to the campus administrative office."),
    validityLabel: z.string().trim().max(80).default("Valid through academic session"),
    visibleFields: z
      .array(z.enum(idCardVisibleFields))
      .min(1)
      .max(10)
      .default(["photo", "admissionNumber", "rollNumber", "classSection", "academicSession", "branchName", "validity", "schoolContact", "signature", "qrCode"]),
    includeQrCode: z.boolean().default(true),
    showDraftWatermark: z.boolean().optional(),
  })
  .strict();

export const printSheetOptionsSchema = z
  .object({
    paperSize: z.enum(["A4_PORTRAIT", "A4_LANDSCAPE"]).default("A4_PORTRAIT"),
    marginTopMm: z.number().min(4).max(30).default(10),
    marginRightMm: z.number().min(4).max(30).default(10),
    marginBottomMm: z.number().min(4).max(30).default(10),
    marginLeftMm: z.number().min(4).max(30).default(10),
    gapXMm: z.number().min(0).max(20).default(6),
    gapYMm: z.number().min(0).max(20).default(6),
    bleedMm: z.number().min(0).max(4).default(0),
    cropMarks: z.boolean().default(true),
    sideMode: z.enum(["FRONT", "BACK", "FRONT_AND_BACK"]).default("FRONT"),
  })
  .strict();

export const idCardTemplateSchema = z
  .object({
    id: z.uuid().optional(),
    name: z.string().trim().min(2).max(80),
    orientation: z.enum(["PORTRAIT", "LANDSCAPE"]).default("PORTRAIT"),
    primaryColorHex: z.string().regex(hexColorRegex).default("#172554"),
    accentColorHex: z.string().regex(hexColorRegex).default("#D4A853"),
    headerText: z.string().trim().min(2).max(120),
    footerText: z
      .string()
      .trim()
      .max(160)
      .default("Property of Issuing School. If found, please return to the school office."),
    visibleFields: z
      .array(z.enum(idCardVisibleFields))
      .min(1)
      .max(10)
      .default(["photo", "admissionNumber", "classSection", "academicSession"]),
    includeQrCode: z.boolean().default(true),
    isDefault: z.boolean().default(false),
    design: idCardDesignConfigSchema.partial().optional(),
  })
  .strict();

export const idCardGenerateSchema = z
  .object({
    templateId: z.uuid().optional(),
    academicSessionId: z.uuid().nullable().optional(),
    expiresAt: z.string().regex(isoDateRegex).nullable().optional(),
    orientation: z.enum(["PORTRAIT", "LANDSCAPE"]).optional(),
    emergencyPhoneOverride: z.string().trim().max(24).nullable().optional(),
    design: idCardDesignConfigSchema.partial().optional(),
    printSheet: printSheetOptionsSchema.partial().optional(),
  })
  .strict();

export const bulkIdCardGenerateSchema = z
  .object({
    studentIds: z.array(z.uuid()).min(1).max(100),
    templateId: z.uuid().optional(),
    academicSessionId: z.uuid().nullable().optional(),
    orientation: z.enum(["PORTRAIT", "LANDSCAPE"]).default("PORTRAIT"),
    expiresAt: z.string().regex(isoDateRegex).nullable().optional(),
    design: idCardDesignConfigSchema.partial().optional(),
    printSheet: printSheetOptionsSchema.partial().optional(),
    exportFormat: z.enum(["PDF_SHEET", "PDF_COMBINED", "ZIP_PDF", "ZIP_PNG", "PNG"]).default("PDF_SHEET"),
    idempotencyKey: z.string().trim().max(80).optional(),
  })
  .strict();

export const certificateDesignConfigSchema = z
  .object({
    templateKey: z.enum(certificateTemplateKeys).default("royal-academic"),
    paperFormat: z.enum(certificatePaperFormats).default("A4_LANDSCAPE"),
    widthMm: z.number().min(120).max(360).default(297),
    heightMm: z.number().min(120).max(360).default(210),
    marginMm: z.number().min(8).max(28).default(14),
    primaryColorHex: z.string().regex(hexColorRegex).default("#172554"),
    secondaryColorHex: z.string().regex(hexColorRegex).default("#3156D8"),
    accentColorHex: z.string().regex(hexColorRegex).default("#D4A853"),
    backgroundColorHex: z.string().regex(hexColorRegex).default("#FFFDF8"),
    textColorHex: z.string().regex(hexColorRegex).default("#0F172A"),
    headingFontFamily: z.enum(documentFontPresets).default("playfair-display"),
    fontFamily: z.enum(documentFontPresets).default("libre-baskerville"),
    fontScale: z.number().min(0.85).max(1.2).default(1),
    textAlign: z.enum(["left", "center"]).default("center"),
    borderStyle: z.enum(["ornate", "double", "classic", "minimal", "none"]).default("ornate"),
    showWatermark: z.boolean().default(true),
    showSeal: z.boolean().default(true),
    showQrCode: z.boolean().default(true),
    showLogo: z.boolean().default(true),
    showSignature: z.boolean().default(true),
    logoPosition: z.enum(["top-center", "top-left", "top-right"]).default("top-center"),
    signatoryPosition: z.enum(["bottom-right", "bottom-center", "bottom-left"]).default("bottom-right"),
    qrPosition: z.enum(["bottom-left", "bottom-right"]).default("bottom-left"),
  })
  .strict();

export const certificateDraftSchema = z
  .object({
    certificateType: z.enum(certificateTypes),
    templateId: z.uuid().optional(),
    academicSessionId: z.uuid().nullable().optional(),
    signatoryTitle: z.string().trim().min(2).max(80).default("Principal"),
    signatoryName: z.string().trim().max(100).nullable().optional(),
    title: z.string().trim().min(2).max(140).optional(),
    introText: z.string().trim().max(400).nullable().optional(),
    remarks: z.string().trim().max(400).nullable().optional(),
    customBodyText: z.string().trim().max(2000).nullable().optional(),
    achievement: z.string().trim().max(240).nullable().optional(),
    eventName: z.string().trim().max(200).nullable().optional(),
    eventDate: z.string().regex(isoDateRegex).nullable().optional(),
    purpose: z.string().trim().max(200).nullable().optional(),
    closingText: z.string().trim().max(400).nullable().optional(),
    design: certificateDesignConfigSchema.partial().optional(),
  })
  .strict();

export const certificateActionSchema = z
  .object({
    action: z.enum(["APPROVE", "ISSUE", "CANCEL", "REISSUE"]),
    reason: z.string().trim().max(300).optional(),
  })
  .strict();

export const certificateTemplateSchema = z
  .object({
    id: z.uuid().optional(),
    name: z.string().trim().min(2).max(100),
    certificateType: z.enum(certificateTypes),
    title: z.string().trim().min(2).max(140),
    introText: z.string().trim().max(500).optional().nullable(),
    bodyTemplate: z.string().trim().min(10).max(2000),
    closingText: z.string().trim().max(500).optional().nullable(),
    defaultSignatoryTitle: z.string().trim().min(2).max(80).default("Principal"),
    defaultSignatoryName: z.string().trim().max(120).optional(),
    isReviewedBySchool: z.boolean().default(false),
    isDefault: z.boolean().default(false),
    design: certificateDesignConfigSchema.partial().optional(),
  })
  .strict();

export const studentTransferSchema = z
  .object({
    transferType: z.enum(studentTransferTypes),
    effectiveDate: z.string().regex(isoDateRegex),
    reason: z.string().trim().min(3).max(400),
    toBranchId: z.uuid().nullable().optional(),
    targetClassName: z.string().trim().max(60).nullable().optional(),
    targetSectionName: z.string().trim().max(40).nullable().optional(),
    destinationSchoolName: z.string().trim().max(160).nullable().optional(),
    issueTransferCertificate: z.boolean().default(false),
  })
  .strict();

export const studentWithdrawSchema = z
  .object({
    outcome: z.enum(["WITHDRAWN", "GRADUATED"]),
    effectiveDate: z.string().regex(isoDateRegex),
    reason: z.string().trim().min(3).max(400),
    certificateId: z.uuid().nullable().optional(),
    revokeAccountAccess: z.boolean().default(true),
  })
  .strict();

export const promotionPreviewSchema = z
  .object({
    sourceAcademicSessionId: z.uuid(),
    targetAcademicSessionId: z.uuid(),
    sourceBranchId: z.uuid().optional(),
    targetBranchId: z.uuid().optional(),
    sourceClassName: z.string().trim().min(1).max(60),
    targetClassName: z.string().trim().min(1).max(60),
    targetSectionName: z.string().trim().max(40).nullable().optional(),
  })
  .strict();

export const promotionExecuteSchema = z
  .object({
    idempotencyKey: z.string().trim().min(8).max(80),
    sourceAcademicSessionId: z.uuid(),
    targetAcademicSessionId: z.uuid(),
    targetBranchId: z.uuid(),
    decisions: z
      .array(
        z
          .object({
            studentId: z.uuid(),
            decision: z.enum(["PROMOTE", "RETAIN", "GRADUATE"]),
            targetClassName: z.string().trim().max(60).nullable().optional(),
            targetSectionName: z.string().trim().max(40).nullable().optional(),
          })
          .strict(),
      )
      .min(1)
      .max(200),
  })
  .strict();

export const accountInviteSchema = z
  .object({
    accountType: z.enum(["STUDENT", "GUARDIAN"]),
    guardianId: z.uuid().optional(),
    email: z.string().trim().email().max(160),
    schoolUsername: z
      .string()
      .trim()
      .min(3)
      .max(48)
      .regex(/^[a-zA-Z0-9._-]+$/)
      .optional(),
    fullName: z.string().trim().min(2).max(120),
    expiresInHours: z.number().int().min(4).max(168).default(72),
  })
  .strict();

export const customFieldDefinitionSchema = z
  .object({
    fieldKey: z
      .string()
      .trim()
      .min(2)
      .max(48)
      .regex(/^[a-z][a-z0-9_]*$/),
    label: z.string().trim().min(2).max(80),
    fieldType: z.enum(studentCustomFieldTypes),
    isRequired: z.boolean().default(false),
    isSensitive: z.boolean().default(false),
    isApprovedForPortal: z.boolean().default(true),
    allowedOptions: z.array(z.string().trim().min(1).max(80)).max(30).default([]),
    displayOrder: z.number().int().min(0).max(500).default(0),
    requiredViewPermission: z.string().trim().max(80).default("students.view"),
  })
  .strict();

export const customFieldValueBatchSchema = z
  .object({
    values: z.record(z.string().trim().min(2).max(48), z.unknown()),
  })
  .strict();

export const exportRequestSchema = z
  .object({
    reportType: z.enum([
      "DIRECTORY",
      "CLASS_WISE",
      "BRANCH_WISE",
      "ADMISSION_RECORDS",
      "GUARDIAN_CONTACTS",
      "ENROLLMENT_HISTORY",
      "CERTIFICATES",
    ]),
    format: z.enum(["CSV", "XLSX", "PDF"]).default("CSV"),
    branchId: z.uuid().optional(),
    academicSessionId: z.uuid().optional(),
    className: z.string().trim().max(60).optional(),
    lifecycleStatus: z.enum(studentLifecycleStatuses).optional(),
    columns: z.array(z.string().trim().min(1).max(48)).min(1).max(20).optional(),
  })
  .strict();

export const studentReportFilterSchema = z
  .object({
    reportKey: z.enum([
      "admission_register",
      "student_strength",
      "class_wise",
      "branch_wise",
      "new_admissions",
      "withdrawn_students",
      "student_transfers",
      "enrollment_history",
      "document_verification",
      "guardian_accounts",
    ]),
    branchId: z.uuid().optional(),
    academicSessionId: z.uuid().optional(),
    className: z.string().trim().max(60).optional(),
    fromDate: z.string().regex(isoDateRegex).optional(),
    toDate: z.string().regex(isoDateRegex).optional(),
  })
  .strict();

export const certificateStatusList = certificateStatuses;
export const enrollmentStatusList = studentEnrollmentStatuses;
export const lifecycleStatusList = studentLifecycleStatuses;
export const documentVerificationList = studentDocumentVerificationStatuses;

export type IdCardPhotoConfigInput = z.infer<typeof idCardPhotoConfigSchema>;
export type IdCardDesignConfigInput = z.infer<typeof idCardDesignConfigSchema>;
export type PrintSheetOptionsInput = z.infer<typeof printSheetOptionsSchema>;
export type IdCardTemplateInput = z.infer<typeof idCardTemplateSchema>;
export type IdCardGenerateInput = z.infer<typeof idCardGenerateSchema>;
export type BulkIdCardGenerateInput = z.infer<typeof bulkIdCardGenerateSchema>;
export type CertificateDesignConfigInput = z.infer<typeof certificateDesignConfigSchema>;
export type CertificateDraftInput = z.infer<typeof certificateDraftSchema>;
export type CertificateActionInput = z.infer<typeof certificateActionSchema>;
export type CertificateTemplateInput = z.infer<typeof certificateTemplateSchema>;
