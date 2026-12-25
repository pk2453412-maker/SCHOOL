import { z } from "zod";
import {
  employeeCertificateTypes,
  employeeDocumentCategories,
  employeeDocumentVerificationStatuses,
  employeeLifecycleStatuses,
  employeeSeparationTypes,
  employmentOfferStatuses,
  employmentTypes,
  exitClearanceStatuses,
  paymentFrequencies,
  performanceReviewStatuses,
  recruitmentPipelineStages,
  salaryComponentKinds,
  teacherAssignmentTypes,
} from "../types/index";

const isoDateRegex = /^\d{4}-\d{2}-\d{2}$/;
const minorAmountRegex = /^\d{1,15}$/;

export const employeeNumberConfigSchema = z
  .object({
    prefix: z.string().trim().min(1).max(20).regex(/^[A-Z0-9_-]+$/i, "Use alphanumeric, underscore, or hyphen"),
    includeYear: z.boolean().default(false),
    padding: z.number().int().min(3).max(10).default(6),
    startingNumber: z.number().int().min(1).max(9999999).default(1),
  })
  .strict();

export const departmentInputSchema = z
  .object({
    code: z.string().trim().min(1).max(32).regex(/^[A-Z0-9_-]+$/i),
    name: z.string().trim().min(2).max(120),
    description: z.string().trim().max(400).nullable().optional(),
    branchId: z.uuid().nullable().optional(),
    parentDepartmentId: z.uuid().nullable().optional(),
    headEmployeeId: z.uuid().nullable().optional(),
    isActive: z.boolean().default(true),
  })
  .strict();

export const designationInputSchema = z
  .object({
    code: z.string().trim().min(1).max(32).regex(/^[A-Z0-9_-]+$/i),
    name: z.string().trim().min(2).max(120),
    categoryKey: z.string().trim().min(2).max(48).default("NON_TEACHING"),
    hierarchyLevel: z.number().int().min(1).max(50).default(5),
    isTeachingRole: z.boolean().default(false),
    isActive: z.boolean().default(true),
  })
  .strict();

export const employeeAddressSchema = z
  .object({
    addressType: z.enum(["RESIDENTIAL", "CORRESPONDENCE"]).default("RESIDENTIAL"),
    line1: z.string().trim().min(2).max(240),
    line2: z.string().trim().max(200).nullable().optional(),
    city: z.string().trim().min(1).max(120),
    stateProvince: z.string().trim().min(1).max(120),
    postalCode: z.string().trim().min(2).max(24),
    countryCode: z.string().trim().length(2).default("IN"),
  })
  .strict();

export const employeeEmergencyContactSchema = z
  .object({
    contactName: z.string().trim().min(2).max(160),
    relationship: z.string().trim().min(2).max(80),
    phone: z.string().trim().min(7).max(32).regex(/^[+\d\s()-]{7,32}$/, "Invalid phone number"),
    priority: z.number().int().min(1).max(5).default(1),
  })
  .strict();

export const employeeQualificationSchema = z
  .object({
    qualification: z.string().trim().min(2).max(160),
    institution: z.string().trim().min(2).max(200),
    specialization: z.string().trim().max(160).nullable().optional(),
    completionYear: z.number().int().min(1950).max(2100),
    gradeOrScore: z.string().trim().max(40).nullable().optional(),
    documentAssetId: z.uuid().nullable().optional(),
  })
  .strict();

export const employeeExperienceSchema = z
  .object({
    organizationName: z.string().trim().min(2).max(200),
    designation: z.string().trim().min(2).max(160),
    startDate: z.string().regex(isoDateRegex),
    endDate: z.string().regex(isoDateRegex).nullable().optional(),
    responsibilitiesSummary: z.string().trim().max(600).nullable().optional(),
  })
  .strict();

export const salaryComponentInputSchema = z
  .object({
    key: z.string().trim().min(1).max(48).regex(/^[A-Z0-9_]+$/i),
    label: z.string().trim().min(1).max(100),
    kind: z.enum(salaryComponentKinds),
    amountMinor: z.string().regex(minorAmountRegex, "Monetary value must be integer minor units"),
    taxable: z.boolean().optional(),
  })
  .strict();

export const salaryStructureInputSchema = z
  .object({
    code: z.string().trim().min(2).max(40).regex(/^[A-Z0-9_-]+$/i),
    name: z.string().trim().min(2).max(160),
    paymentFrequency: z.enum(paymentFrequencies).default("MONTHLY"),
    currency: z.string().trim().length(3).default("INR"),
    components: z.array(salaryComponentInputSchema).min(1).max(25),
    isActive: z.boolean().default(true),
  })
  .strict();

export const compensationAssignmentInputSchema = z
  .object({
    salaryStructureId: z.uuid().nullable().optional(),
    effectiveFrom: z.string().regex(isoDateRegex),
    effectiveTo: z.string().regex(isoDateRegex).nullable().optional(),
    paymentFrequency: z.enum(paymentFrequencies).default("MONTHLY"),
    currency: z.string().trim().length(3).default("INR"),
    components: z.array(salaryComponentInputSchema).min(1).max(25),
    revisionReason: z.string().trim().min(3).max(300),
  })
  .strict();

export const employeeWizardSchema = z
  .object({
    // Step 1: Employment Information
    categoryKey: z.string().trim().min(2).max(48).default("NON_TEACHING"),
    employmentType: z.enum(employmentTypes).default("PERMANENT"),
    joiningDate: z.string().regex(isoDateRegex),
    departmentId: z.uuid().nullable().optional(),
    designationId: z.uuid().nullable().optional(),
    branchId: z.uuid(),
    reportingManagerEmployeeId: z.uuid().nullable().optional(),
    probationPeriodMonths: z.number().int().min(0).max(36).default(6),
    noticePeriodDays: z.number().int().min(0).max(180).default(30),
    employeeCode: z.string().trim().max(64).optional(),
    legacyCode: z.string().trim().max(80).nullable().optional(),
    // Step 2: Personal Information
    firstName: z.string().trim().min(1).max(100),
    middleName: z.string().trim().max(100).nullable().optional(),
    lastName: z.string().trim().min(1).max(100),
    displayName: z.string().trim().max(220).optional(),
    dateOfBirth: z.string().regex(isoDateRegex).nullable().optional(),
    gender: z.enum(["FEMALE", "MALE", "NON_BINARY", "PREFER_NOT_TO_SAY", "UNSPECIFIED"]).default("UNSPECIFIED"),
    officialEmail: z.string().trim().email().max(200).nullable().optional(),
    personalEmail: z.string().trim().email().max(200).nullable().optional(),
    personalPhone: z.string().trim().min(7).max(32).regex(/^[+\d\s()-]{7,32}$/).nullable().optional(),
    photoAssetId: z.uuid().nullable().optional(),
    // Step 3: Address & Emergency Contact
    addresses: z.array(employeeAddressSchema).max(2).default([]),
    emergencyContacts: z.array(employeeEmergencyContactSchema).max(3).default([]),
    // Step 4 & 5: Qualifications & Previous Experience
    qualifications: z.array(employeeQualificationSchema).max(15).default([]),
    experiences: z.array(employeeExperienceSchema).max(15).default([]),
    // Optional Teacher profile fields
    teacherProfile: z
      .object({
        subjectExpertise: z.array(z.string().trim().min(1).max(80)).max(20).default([]),
        gradeLevels: z.array(z.string().trim().min(1).max(40)).max(15).default([]),
        certifications: z.array(z.string().trim().min(1).max(120)).max(15).default([]),
        languages: z.array(z.string().trim().min(1).max(40)).max(10).default([]),
        highestQualification: z.string().trim().max(160).nullable().optional(),
        yearsTeachingExperience: z.number().min(0).max(70).default(0),
        biography: z.string().trim().max(2000).nullable().optional(),
        isClassTeacherEligible: z.boolean().default(true),
        isAcademicCoordinator: z.boolean().default(false),
      })
      .optional(),
    // Step 7: Optional Compensation (requires hr.compensation.manage)
    initialCompensation: compensationAssignmentInputSchema.optional(),
    // Step 8: Optional ERP Account (requires employees.manage_accounts)
    erpAccountInvite: z
      .object({
        invite: z.boolean().default(false),
        roleKey: z.string().trim().min(2).max(60).optional(),
        branchIds: z.array(z.uuid()).max(20).default([]),
      })
      .optional(),
    // Lifecycle confirmation
    initialStatus: z.enum(["DRAFT", "ONBOARDING", "ACTIVE"]).default("ACTIVE"),
    confirmDuplicateOverride: z.boolean().default(false),
  })
  .strict();

export const employeeLifecycleTransitionSchema = z
  .object({
    toStatus: z.enum(employeeLifecycleStatuses),
    effectiveDate: z.string().regex(isoDateRegex),
    reason: z.string().trim().min(3).max(400),
  })
  .strict();

export const teacherClassAssignmentSchema = z
  .object({
    academicSessionId: z.uuid(),
    branchId: z.uuid(),
    className: z.string().trim().min(1).max(100),
    sectionName: z.string().trim().max(60).nullable().optional(),
    subjectName: z.string().trim().max(120).nullable().optional(),
    assignmentType: z.enum(teacherAssignmentTypes).default("SUBJECT_TEACHER"),
    status: z.enum(["ACTIVE", "PENDING_ASSIGNMENT", "COMPLETED"]).default("PENDING_ASSIGNMENT"),
    effectiveFrom: z.string().regex(isoDateRegex),
    effectiveTo: z.string().regex(isoDateRegex).nullable().optional(),
  })
  .strict();

export const employeeReportingAssignmentSchema = z
  .object({
    managerEmployeeId: z.uuid(),
    reportingRole: z.enum(["REPORTING_MANAGER", "DEPARTMENT_HEAD", "BRANCH_MANAGER", "FUNCTIONAL_SUPERVISOR"]).default("REPORTING_MANAGER"),
    effectiveFrom: z.string().regex(isoDateRegex),
  })
  .strict();

export const employmentContractInputSchema = z
  .object({
    contractType: z.enum(employmentTypes),
    startDate: z.string().regex(isoDateRegex),
    endDate: z.string().regex(isoDateRegex).nullable().optional(),
    probationTerms: z.string().trim().max(400).nullable().optional(),
    workingArrangement: z.string().trim().min(2).max(80).default("ONSITE_FULL_TIME"),
    noticePeriodDays: z.number().int().min(0).max(180).default(30),
    compensationSummary: z.string().trim().max(240).nullable().optional(),
    signedDocumentAssetId: z.uuid().nullable().optional(),
    renewedFromId: z.uuid().nullable().optional(),
  })
  .strict();

export const employeeDocumentUploadSchema = z
  .object({
    category: z.enum(employeeDocumentCategories),
    title: z.string().trim().min(2).max(160),
    expiresAt: z.string().regex(isoDateRegex).nullable().optional(),
  })
  .strict();

export const employeeDocumentVerifySchema = z
  .object({
    verificationStatus: z.enum(employeeDocumentVerificationStatuses),
    verificationNotes: z.string().trim().max(500).nullable().optional(),
    rejectionReason: z.string().trim().max(500).nullable().optional(),
  })
  .strict();

export const employeeAccountProvisionSchema = z
  .object({
    roleKey: z.string().trim().min(2).max(60),
    branchIds: z.array(z.uuid()).max(20).default([]),
    email: z.string().trim().email().max(200).optional(),
  })
  .strict();

export const employeeBankDetailsInputSchema = z
  .object({
    accountHolderName: z.string().trim().min(2).max(160),
    bankName: z.string().trim().min(2).max(160),
    accountNumber: z
      .string()
      .trim()
      .min(6)
      .max(34)
      .regex(/^[A-Z0-9]{6,34}$/i, "Account number must contain 6-34 alphanumeric characters without spaces"),
    routingCode: z
      .string()
      .trim()
      .min(4)
      .max(24)
      .regex(/^[A-Z0-9-]{4,24}$/i, "Invalid IFSC or bank routing code"),
    verificationStatus: z.enum(["PENDING", "VERIFIED", "FAILED"]).default("PENDING"),
  })
  .strict();

export const recruitmentRequisitionSchema = z
  .object({
    positionTitle: z.string().trim().min(2).max(180),
    departmentId: z.uuid().nullable().optional(),
    designationId: z.uuid().nullable().optional(),
    branchId: z.uuid().nullable().optional(),
    vacancies: z.number().int().min(1).max(200).default(1),
    employmentType: z.enum(employmentTypes).default("PERMANENT"),
    requiredQualification: z.string().trim().min(2).max(400),
    minExperienceYears: z.number().int().min(0).max(50).default(0),
    compensationBandSummary: z.string().trim().max(160).nullable().optional(),
    description: z.string().trim().min(10).max(6000),
    hiringManagerEmployeeId: z.uuid().nullable().optional(),
    applicationDeadline: z.string().regex(isoDateRegex).nullable().optional(),
    createDraftJobOpening: z.boolean().default(false),
  })
  .strict();

export const recruitmentCandidateStageSchema = z
  .object({
    stage: z.enum(recruitmentPipelineStages),
    internalNotes: z.string().trim().max(2000).nullable().optional(),
    assignedReviewerUserId: z.uuid().nullable().optional(),
  })
  .strict();

export const recruitmentInterviewSchema = z
  .object({
    roundName: z.string().trim().min(2).max(80),
    scheduledAt: z.string().datetime({ offset: true }),
    interviewType: z.enum(["IN_PERSON", "VIDEO", "DEMO_CLASS", "PANEL"]).default("IN_PERSON"),
    locationOrLink: z.string().trim().max(300).nullable().optional(),
    interviewerUserIds: z.array(z.uuid()).min(1).max(10),
    evaluationCriteria: z.array(z.string().trim().min(2).max(120)).max(10).default([]),
  })
  .strict();

export const recruitmentFeedbackSchema = z
  .object({
    rating: z.number().int().min(1).max(5),
    recommendation: z.enum(["STRONG_HIRE", "HIRE", "HOLD", "DO_NOT_HIRE"]),
    privateNotes: z.string().trim().min(5).max(3000),
  })
  .strict();

export const employmentOfferInputSchema = z
  .object({
    candidateId: z.uuid(),
    positionTitle: z.string().trim().min(2).max(180),
    departmentId: z.uuid().nullable().optional(),
    designationId: z.uuid().nullable().optional(),
    branchId: z.uuid().nullable().optional(),
    employmentType: z.enum(employmentTypes).default("PERMANENT"),
    proposedJoiningDate: z.string().regex(isoDateRegex),
    validUntilDate: z.string().regex(isoDateRegex),
    annualGrossMinor: z.string().regex(minorAmountRegex),
    currency: z.string().trim().length(3).default("INR"),
    probationMonths: z.number().int().min(0).max(36).default(6),
    signatoryName: z.string().trim().min(2).max(160),
    signatoryTitle: z.string().trim().min(2).max(120).default("HR Manager"),
  })
  .strict();

export const employmentOfferTransitionSchema = z
  .object({
    toStatus: z.enum(employmentOfferStatuses),
  })
  .strict();

export const convertCandidateSchema = z
  .object({
    branchId: z.uuid(),
    departmentId: z.uuid().nullable().optional(),
    designationId: z.uuid().nullable().optional(),
    categoryKey: z.string().trim().min(2).max(48).default("TEACHING"),
    employmentType: z.enum(employmentTypes).default("PERMANENT"),
    joiningDate: z.string().regex(isoDateRegex),
    confirmDuplicateOverride: z.boolean().default(false),
    sendErpInvite: z.boolean().default(false),
    inviteRoleKey: z.string().trim().max(60).optional(),
  })
  .strict();

export const onboardingTaskUpdateSchema = z
  .object({
    isCompleted: z.boolean(),
    evidenceNote: z.string().trim().max(400).nullable().optional(),
  })
  .strict();

export const performanceReviewInputSchema = z
  .object({
    reviewPeriodLabel: z.string().trim().min(3).max(80),
    criteriaScores: z
      .array(
        z
          .object({
            criterion: z.string().trim().min(2).max(120),
            score: z.number().min(1).max(5),
            comment: z.string().trim().max(400).optional(),
          })
          .strict(),
      )
      .min(1)
      .max(20),
    goals: z
      .array(
        z
          .object({
            goal: z.string().trim().min(2).max(200),
            status: z.enum(["NOT_STARTED", "IN_PROGRESS", "ACHIEVED"]),
          })
          .strict(),
      )
      .max(15)
      .default([]),
    reviewerComments: z.string().trim().max(3000).nullable().optional(),
    developmentPlan: z.string().trim().max(3000).nullable().optional(),
    status: z.enum(performanceReviewStatuses).default("DRAFT"),
  })
  .strict();

export const trainingRecordInputSchema = z
  .object({
    title: z.string().trim().min(2).max(200),
    category: z.enum([
      "TEACHING_WORKSHOP",
      "TECHNOLOGY",
      "SCHOOL_POLICY",
      "SAFETY",
      "CERTIFICATION",
      "LEADERSHIP",
      "OTHER",
    ]),
    organizer: z.string().trim().min(2).max(160),
    startDate: z.string().regex(isoDateRegex),
    endDate: z.string().regex(isoDateRegex).nullable().optional(),
    completionStatus: z.enum(["PLANNED", "IN_PROGRESS", "COMPLETED", "CANCELLED"]).default("IN_PROGRESS"),
    costEstimateSummary: z.string().trim().max(80).nullable().optional(),
  })
  .strict();

export const employeeTransferPromotionSchema = z
  .object({
    actionKind: z.enum(["BRANCH_TRANSFER", "DEPARTMENT_TRANSFER", "PROMOTION"]),
    toBranchId: z.uuid().nullable().optional(),
    toDepartmentId: z.uuid().nullable().optional(),
    toDesignationId: z.uuid().nullable().optional(),
    effectiveDate: z.string().regex(isoDateRegex),
    reason: z.string().trim().min(5).max(400),
    optionalCompensation: compensationAssignmentInputSchema.optional(),
  })
  .strict()
  .superRefine((input, ctx) => {
    if (input.actionKind === "BRANCH_TRANSFER" && !input.toBranchId) {
      ctx.addIssue({
        code: "custom",
        path: ["toBranchId"],
        message: "A target branch is required for a branch transfer.",
      });
    }
  });

export const employeeSeparationInputSchema = z
  .object({
    separationType: z.enum(employeeSeparationTypes),
    noticeDate: z.string().regex(isoDateRegex),
    lastWorkingDate: z.string().regex(isoDateRegex),
    reason: z.string().trim().min(5).max(500),
    finalizeAccessRevocationNow: z.boolean().default(false),
  })
  .strict();

export const exitClearanceUpdateSchema = z
  .object({
    status: z.enum(exitClearanceStatuses),
    note: z.string().trim().max(300).nullable().optional(),
  })
  .strict();

export const employeeIdCardIssueSchema = z
  .object({
    orientation: z.enum(["PORTRAIT", "LANDSCAPE"]).default("PORTRAIT"),
    expiresAt: z.string().regex(isoDateRegex).nullable().optional(),
    includeQrCode: z.boolean().default(true),
  })
  .strict();

export const employeeCertificateIssueSchema = z
  .object({
    certificateType: z.enum(employeeCertificateTypes),
    signatoryName: z.string().trim().min(2).max(160),
    signatoryTitle: z.string().trim().min(2).max(120),
    remarks: z.string().trim().max(500).nullable().optional(),
    issueImmediately: z.boolean().default(true),
  })
  .strict();

export const hrmsCustomFieldDefinitionSchema = z
  .object({
    fieldKey: z.string().trim().min(2).max(64).regex(/^[a-z0-9_]+$/),
    label: z.string().trim().min(2).max(120),
    fieldType: z.enum(["TEXT", "NUMBER", "DATE", "SELECT", "MULTI_SELECT", "BOOLEAN"]),
    isRequired: z.boolean().default(false),
    isSensitive: z.boolean().default(false),
    options: z.array(z.string().trim().min(1).max(80)).max(30).default([]),
    displayOrder: z.number().int().min(0).max(500).default(0),
  })
  .strict();
