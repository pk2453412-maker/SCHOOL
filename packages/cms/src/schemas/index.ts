import { z } from "zod";
import { safeHrefSchema, safeTextSchema, shortLabelSchema } from "@arclivo/website-builder";

export const cmsStatusSchema = z.enum(["DRAFT", "IN_REVIEW", "CHANGES_REQUESTED", "APPROVED", "ARCHIVED"]);
export const supportedLocaleSchema = z.string().trim().min(2).max(16).regex(/^[a-z]{2}(-[A-Z]{2})?$/);
export const safeSlugSchema = z
  .string()
  .trim()
  .min(1)
  .max(120)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug must contain lowercase alphanumeric words separated by hyphens");

export const richTextSpanSchema = z
  .object({
    text: safeTextSchema.min(1).max(2000),
    bold: z.boolean().optional(),
    italic: z.boolean().optional(),
    href: safeHrefSchema.optional(),
  })
  .strict();

export const richTextBlockSchema = z
  .object({
    type: z.enum(["heading", "paragraph", "blockquote", "bullet-list", "ordered-list", "table", "image"]),
    level: z.union([z.literal(2), z.literal(3), z.literal(4)]).optional(),
    align: z.enum(["left", "center", "right"]).optional(),
    spans: z.array(richTextSpanSchema).max(60).optional(),
    items: z.array(z.array(richTextSpanSchema).max(30)).max(50).optional(),
    rows: z.array(z.array(safeTextSchema.max(400)).max(12)).max(40).optional(),
    imageAssetId: z.uuid().optional(),
    caption: safeTextSchema.max(240).optional(),
    alt: safeTextSchema.max(240).optional(),
  })
  .strict();

export const richTextDocumentSchema = z
  .object({
    schemaVersion: z.literal(1),
    blocks: z.array(richTextBlockSchema).max(80),
  })
  .strict();

export const publicSchoolProfileInputSchema = z
  .object({
    introduction: safeTextSchema.min(1).max(4000),
    history: safeTextSchema.max(4000).optional(),
    mission: safeTextSchema.max(1500).optional(),
    vision: safeTextSchema.max(1500).optional(),
    values: z.array(shortLabelSchema).max(12).default([]),
    motto: safeTextSchema.max(240).optional(),
    establishmentYear: z.number().int().min(1800).max(2100).nullable().optional(),
    educationBoard: safeTextSchema.max(160).optional(),
    approvedAffiliationText: safeTextSchema.max(400).optional(),
    affiliationVerified: z.boolean().default(false),
    campusSummary: safeTextSchema.max(2000).optional(),
    educationalPhilosophy: safeTextSchema.max(2500).optional(),
    publicEmail: z.email().max(200).optional(),
    publicPhone: safeTextSchema.max(40).optional(),
    publicAddress: safeTextSchema.max(400).optional(),
    officeHours: safeTextSchema.max(200).optional(),
    locale: supportedLocaleSchema.default("en"),
  })
  .strict();

export const publicStaffProfileInputSchema = z
  .object({
    branchId: z.uuid().nullable().optional(),
    profileGroup: z.enum(["PRINCIPAL", "DIRECTOR", "MANAGEMENT", "TEACHER"]),
    displayName: safeTextSchema.min(1).max(160),
    designation: safeTextSchema.min(1).max(160),
    department: safeTextSchema.max(120).optional(),
    subjectSpecialization: safeTextSchema.max(200).optional(),
    qualifications: safeTextSchema.max(300).optional(),
    experienceSummary: safeTextSchema.max(300).optional(),
    biography: safeTextSchema.max(3000).optional(),
    publicMessage: safeTextSchema.max(4000).optional(),
    photoAssetId: z.uuid().nullable().optional(),
    displayOrder: z.number().int().min(0).max(10_000).default(0),
    isVisible: z.boolean().default(true),
    linkedEmployeeRef: safeTextSchema.max(80).nullable().optional(),
    locale: supportedLocaleSchema.default("en"),
  })
  .strict();

export const academicProgramInputSchema = z
  .object({
    branchId: z.uuid().nullable().optional(),
    category: z.enum(["GRADE_LEVEL", "PROGRAM", "DEPARTMENT", "METHODOLOGY", "CURRICULUM", "STREAM", "EXTRACURRICULAR"]),
    title: safeTextSchema.min(1).max(200),
    subtitle: safeTextSchema.max(200).optional(),
    gradeRange: safeTextSchema.max(120).optional(),
    description: safeTextSchema.min(1).max(4000),
    subjects: z.array(shortLabelSchema).max(30).default([]),
    documentAssetId: z.uuid().nullable().optional(),
    displayOrder: z.number().int().min(0).max(10_000).default(0),
    locale: supportedLocaleSchema.default("en"),
  })
  .strict();

export const publicFacilityInputSchema = z
  .object({
    branchId: z.uuid().nullable().optional(),
    name: safeTextSchema.min(1).max(200),
    category: z.enum([
      "CLASSROOMS",
      "LIBRARY",
      "SCIENCE_LAB",
      "COMPUTER_LAB",
      "SPORTS",
      "TRANSPORT",
      "HOSTEL",
      "MEDICAL",
      "AUDITORIUM",
      "PLAYGROUND",
      "ACCESSIBILITY",
      "INFRASTRUCTURE",
    ]),
    description: safeTextSchema.min(1).max(3000),
    services: z.array(shortLabelSchema).max(20).default([]),
    imageAssetIds: z.array(z.uuid()).max(12).default([]),
    displayOrder: z.number().int().min(0).max(10_000).default(0),
    isVisible: z.boolean().default(true),
    locale: supportedLocaleSchema.default("en"),
  })
  .strict();

export const schoolNoticeInputSchema = z
  .object({
    branchId: z.uuid().nullable().optional(),
    title: safeTextSchema.min(1).max(220),
    slug: safeSlugSchema,
    summary: safeTextSchema.min(1).max(600),
    content: richTextDocumentSchema,
    category: z.enum(["ADMISSIONS", "ACADEMICS", "EXAMINATIONS", "HOLIDAYS", "EVENTS", "IMPORTANT", "GENERAL"]),
    priority: z.enum(["LOW", "NORMAL", "HIGH", "URGENT"]).default("NORMAL"),
    startsAt: z.iso.datetime({ offset: true }).nullable().optional(),
    expiresAt: z.iso.datetime({ offset: true }).nullable().optional(),
    attachmentAssetIds: z.array(z.uuid()).max(6).default([]),
    featured: z.boolean().default(false),
    isVisible: z.boolean().default(true),
    locale: supportedLocaleSchema.default("en"),
  })
  .strict();

export const schoolEventInputSchema = z
  .object({
    branchId: z.uuid().nullable().optional(),
    title: safeTextSchema.min(1).max(220),
    slug: safeSlugSchema,
    summary: safeTextSchema.min(1).max(600),
    description: richTextDocumentSchema,
    category: z.enum(["ACADEMIC", "SPORTS", "CULTURAL", "ANNUAL_FUNCTION", "WORKSHOP", "CELEBRATION", "GENERAL"]),
    startAt: z.iso.datetime({ offset: true }),
    endAt: z.iso.datetime({ offset: true }).nullable().optional(),
    timezone: safeTextSchema.min(2).max(64).default("Asia/Kolkata"),
    venue: safeTextSchema.max(200).optional(),
    coverAssetId: z.uuid().nullable().optional(),
    galleryAlbumId: z.uuid().nullable().optional(),
    featured: z.boolean().default(false),
    locale: supportedLocaleSchema.default("en"),
  })
  .strict()
  .refine(
    (data) => !data.endAt || new Date(data.endAt).getTime() >= new Date(data.startAt).getTime(),
    "Event end time must not precede start time",
  );

export const schoolCalendarEntryInputSchema = z
  .object({
    branchId: z.uuid().nullable().optional(),
    title: safeTextSchema.min(1).max(200),
    category: z.enum(["HOLIDAY", "ADMISSION", "EXAMINATION", "CELEBRATION", "SPORTS", "PARENT_MEETING", "ACTIVITY"]),
    entryDate: z.iso.date(),
    endDate: z.iso.date().nullable().optional(),
    description: safeTextSchema.max(800).optional(),
    isAllDay: z.boolean().default(true),
    locale: supportedLocaleSchema.default("en"),
  })
  .strict();

export const galleryAlbumInputSchema = z
  .object({
    branchId: z.uuid().nullable().optional(),
    title: safeTextSchema.min(1).max(200),
    slug: safeSlugSchema,
    description: safeTextSchema.max(1000).optional(),
    category: z.enum([
      "CAMPUS",
      "ANNUAL_FUNCTION",
      "SPORTS",
      "SCIENCE_EXHIBITION",
      "CULTURAL",
      "CLASSROOM",
      "CELEBRATIONS",
      "TRIPS",
    ]),
    coverAssetId: z.uuid().nullable().optional(),
    eventId: z.uuid().nullable().optional(),
    featured: z.boolean().default(false),
    items: z
      .array(
        z
          .object({
            assetId: z.uuid(),
            caption: safeTextSchema.max(240).optional(),
            altText: safeTextSchema.min(1).max(240),
            sortOrder: z.number().int().min(0).max(1000).default(0),
            isFeatured: z.boolean().default(false),
          })
          .strict(),
      )
      .max(60)
      .default([]),
    locale: supportedLocaleSchema.default("en"),
  })
  .strict();

export const publicVideoInputSchema = z
  .object({
    title: safeTextSchema.min(1).max(200),
    description: safeTextSchema.max(1000).optional(),
    category: z.enum(["CAMPUS_TOUR", "EVENTS", "ACADEMICS", "SPORTS", "MESSAGES"]),
    sourceType: z.enum(["EXTERNAL_ALLOWLISTED", "VPS_HOSTED"]),
    externalUrl: z.string().url().max(400).nullable().optional(),
    videoAssetId: z.uuid().nullable().optional(),
    thumbnailAssetId: z.uuid().nullable().optional(),
    durationSeconds: z.number().int().min(1).max(7200).nullable().optional(),
    displayOrder: z.number().int().min(0).max(1000).default(0),
    isVisible: z.boolean().default(true),
  })
  .strict();

export const publicAchievementInputSchema = z
  .object({
    title: safeTextSchema.min(1).max(220),
    category: z.enum(["ACADEMIC", "SPORTS", "CULTURAL", "OLYMPIAD", "SCHOOL_RECOGNITION", "STAFF_RECOGNITION"]),
    description: safeTextSchema.min(1).max(2000),
    achievedOn: z.iso.date().nullable().optional(),
    awardingOrganization: safeTextSchema.max(200).optional(),
    imageAssetId: z.uuid().nullable().optional(),
    documentAssetId: z.uuid().nullable().optional(),
    displayOrder: z.number().int().min(0).max(1000).default(0),
    featured: z.boolean().default(false),
  })
  .strict();

export const publicTestimonialInputSchema = z
  .object({
    content: safeTextSchema.min(5).max(1500),
    authorName: safeTextSchema.min(1).max(120),
    relationship: safeTextSchema.min(1).max(120),
    photoAssetId: z.uuid().nullable().optional(),
    rating: z.number().int().min(1).max(5).nullable().optional(),
    displayOrder: z.number().int().min(0).max(1000).default(0),
    genuineConsentVerified: z.boolean().default(false),
  })
  .strict();

export const publicFeeInfoInputSchema = z
  .object({
    branchId: z.uuid().nullable().optional(),
    academicSession: safeTextSchema.min(2).max(60),
    className: safeTextSchema.min(1).max(80),
    feeCategory: safeTextSchema.min(1).max(120),
    description: safeTextSchema.max(500).optional(),
    amountMinor: z.string().regex(/^\d{1,15}$/, "Monetary amount must use exact minor integer units"),
    currencyCode: z.string().regex(/^[A-Z]{3}$/).default("INR"),
    billingFrequency: z.enum(["ONE_TIME", "MONTHLY", "QUARTERLY", "TERMLY", "ANNUAL"]),
    paymentInstructions: safeTextSchema.max(800).optional(),
    prospectusAssetId: z.uuid().nullable().optional(),
    effectiveDate: z.iso.date().nullable().optional(),
    displayOrder: z.number().int().min(0).max(1000).default(0),
  })
  .strict();

export const publicDownloadInputSchema = z
  .object({
    title: safeTextSchema.min(1).max(200),
    description: safeTextSchema.max(600).optional(),
    category: z.enum([
      "PROSPECTUS",
      "ADMISSION_FORMS",
      "CALENDAR",
      "ACADEMIC",
      "FEE_INFO",
      "NOTICES",
      "POLICIES",
      "DISCLOSURES",
    ]),
    fileAssetId: z.uuid(),
    languageCode: supportedLocaleSchema.default("en"),
    effectiveDate: z.iso.date().nullable().optional(),
    expiresAt: z.iso.date().nullable().optional(),
  })
  .strict();

export const disclosureDocumentInputSchema = z
  .object({
    categoryKey: safeTextSchema.min(1).max(80),
    categoryTitle: safeTextSchema.min(1).max(160),
    title: safeTextSchema.min(1).max(220),
    description: safeTextSchema.max(800).optional(),
    documentAssetId: z.uuid(),
    effectiveDate: z.iso.date().nullable().optional(),
    reviewReminderDate: z.iso.date().nullable().optional(),
    displayOrder: z.number().int().min(0).max(1000).default(0),
  })
  .strict();

export const jobOpeningInputSchema = z
  .object({
    branchId: z.uuid().nullable().optional(),
    title: safeTextSchema.min(1).max(200),
    slug: safeSlugSchema,
    department: safeTextSchema.min(1).max(120),
    employmentType: z.enum(["FULL_TIME", "PART_TIME", "CONTRACT", "VISITING"]),
    location: safeTextSchema.max(200).optional(),
    requiredQualifications: safeTextSchema.min(1).max(2000),
    experienceRequirement: safeTextSchema.max(500).optional(),
    description: safeTextSchema.min(1).max(5000),
    applicationDeadline: z.iso.date().nullable().optional(),
    isOpen: z.boolean().default(true),
  })
  .strict();

export const admissionConfigInputSchema = z
  .object({
    branchId: z.uuid().nullable().optional(),
    isOpen: z.boolean().default(false),
    academicSession: safeTextSchema.min(2).max(60),
    availableClasses: z.array(shortLabelSchema).max(30).default([]),
    eligibilitySummary: safeTextSchema.max(2500).optional(),
    ageRequirements: safeTextSchema.max(1500).optional(),
    processSteps: z.array(safeTextSchema.max(400)).max(12).default([]),
    requiredDocuments: z.array(shortLabelSchema).max(20).default([]),
    opensOn: z.iso.date().nullable().optional(),
    closesOn: z.iso.date().nullable().optional(),
    contactEmail: z.email().max(200).optional(),
    contactPhone: safeTextSchema.max(40).optional(),
    instructions: safeTextSchema.max(3000).optional(),
    faqs: z
      .array(
        z
          .object({
            question: safeTextSchema.min(1).max(300),
            answer: safeTextSchema.min(1).max(2000),
          })
          .strict(),
      )
      .max(20)
      .default([]),
  })
  .strict();

export const formFieldDefinitionSchema = z
  .object({
    key: z.string().trim().min(1).max(60).regex(/^[a-z][a-zA-Z0-9_]*$/),
    label: shortLabelSchema,
    type: z.enum(["text", "email", "phone", "date", "number", "select", "radio", "checkbox", "textarea", "file"]),
    required: z.boolean().default(false),
    step: z.number().int().min(1).max(6).optional(),
    placeholder: safeTextSchema.max(160).optional(),
    helpText: safeTextSchema.max(300).optional(),
    options: z.array(shortLabelSchema).max(40).optional(),
    maxLength: z.number().int().min(1).max(4000).optional(),
  })
  .strict();

export const admissionFormDefinitionSchema = z
  .object({
    formName: safeTextSchema.min(1).max(160),
    academicSession: safeTextSchema.min(2).max(60),
    branchId: z.uuid().nullable().optional(),
    availableClasses: z.array(shortLabelSchema).max(30).default([]),
    instructions: safeTextSchema.max(2000).optional(),
    isActive: z.boolean().default(true),
    successMessage: safeTextSchema.min(1).max(600),
    fields: z.array(formFieldDefinitionSchema).max(40),
    allowedDocumentTypes: z.array(shortLabelSchema).max(10).default([]),
  })
  .strict();

export const admissionEnquiryIntakeSchema = z
  .object({
    guardianName: safeTextSchema.min(2).max(140),
    email: z.email().max(200).optional(),
    phone: safeTextSchema.min(6).max(30).optional(),
    interestedClass: shortLabelSchema,
    preferredBranchId: z.uuid().nullable().optional(),
    message: safeTextSchema.max(1200).optional(),
    privacyAccepted: z.literal(true, { message: "Privacy acknowledgement is required" }),
    website_hp: z.string().max(100).optional(),
  })
  .strict()
  .refine((d) => Boolean(d.email || d.phone), "Please provide either an email address or phone number");

export const contactEnquiryIntakeSchema = z
  .object({
    senderName: safeTextSchema.min(2).max(140),
    email: z.email().max(200).optional(),
    phone: safeTextSchema.min(6).max(30).optional(),
    category: z.enum(["GENERAL", "ADMISSIONS", "TRANSPORT", "FEEDBACK", "OTHER"]).default("GENERAL"),
    subject: safeTextSchema.min(2).max(200),
    message: safeTextSchema.min(5).max(3000),
    privacyAccepted: z.literal(true, { message: "Privacy acknowledgement is required" }),
    website_hp: z.string().max(100).optional(),
  })
  .strict()
  .refine((d) => Boolean(d.email || d.phone), "Please provide either an email address or phone number");

export const admissionApplicationIntakeSchema = z
  .object({
    formDefinitionId: z.uuid().nullable().optional(),
    formVersion: z.number().int().min(1).default(1),
    academicSession: safeTextSchema.min(2).max(60),
    applyingClass: shortLabelSchema,
    preferredBranchId: z.uuid().nullable().optional(),
    studentName: safeTextSchema.min(2).max(160),
    dateOfBirth: z.iso.date().nullable().optional(),
    guardianName: safeTextSchema.min(2).max(160),
    relationship: safeTextSchema.min(2).max(80),
    guardianPhone: safeTextSchema.min(6).max(30),
    guardianEmail: z.email().max(200).optional(),
    contactPreference: z.enum(["PHONE", "EMAIL", "EITHER"]).default("EITHER"),
    addressLine: safeTextSchema.min(3).max(300),
    city: safeTextSchema.min(1).max(120),
    stateProvince: safeTextSchema.min(1).max(120),
    postalCode: safeTextSchema.min(2).max(24),
    previousSchool: safeTextSchema.max(200).optional(),
    previousClass: safeTextSchema.max(80).optional(),
    previousAcademicNotes: safeTextSchema.max(1000).optional(),
    documentAssetIds: z.array(z.uuid()).max(6).default([]),
    customResponses: z.record(z.string().max(60), safeTextSchema.max(1000)).default({}),
    privacyAccepted: z.literal(true, { message: "Privacy acknowledgement and guardian confirmation are required" }),
    guardianConfirmed: z.literal(true, { message: "Guardian confirmation is required" }),
    website_hp: z.string().max(100).optional(),
  })
  .strict();

export const careerApplicationIntakeSchema = z
  .object({
    jobOpeningId: z.uuid(),
    applicantName: safeTextSchema.min(2).max(160),
    email: z.email().max(200),
    phone: safeTextSchema.min(6).max(30),
    qualifications: safeTextSchema.min(2).max(1000),
    experienceSummary: safeTextSchema.min(2).max(1500),
    coverLetter: safeTextSchema.max(3000).optional(),
    resumeAssetId: z.uuid().nullable().optional(),
    privacyAccepted: z.literal(true),
    website_hp: z.string().max(100).optional(),
  })
  .strict();

export const alumniRegistrationIntakeSchema = z
  .object({
    fullName: safeTextSchema.min(2).max(160),
    graduationYear: z.number().int().min(1940).max(2035),
    email: z.email().max(200),
    phone: safeTextSchema.max(30).optional(),
    professionOrAchievement: safeTextSchema.max(300).optional(),
    storyNote: safeTextSchema.max(1500).optional(),
    privacyAccepted: z.literal(true),
    website_hp: z.string().max(100).optional(),
  })
  .strict();

export const alumniProfileInputSchema = z
  .object({
    displayName: safeTextSchema.min(2).max(160),
    graduationYear: z.number().int().min(1940).max(2035),
    achievementHeadline: safeTextSchema.max(240).optional(),
    story: safeTextSchema.min(5).max(3000),
    photoAssetId: z.uuid().nullable().optional(),
    displayOrder: z.number().int().min(0).max(1000).default(0),
    isVisible: z.boolean().default(true),
  })
  .strict();

export const publicationConsentInputSchema = z
  .object({
    fileAssetId: z.uuid(),
    approvalStatus: z.enum(["NOT_REQUIRED", "PENDING", "VERIFIED", "REVOKED"]),
    publicationPurpose: safeTextSchema.min(2).max(240),
    consentReference: safeTextSchema.max(120).optional(),
    withdrawalReason: safeTextSchema.max(400).optional(),
  })
  .strict();

export const contentApprovalDecisionSchema = z
  .object({
    decision: z.enum(["APPROVED", "CHANGES_REQUESTED"]),
    comment: safeTextSchema.max(1000).optional(),
  })
  .strict();

export const applicationReviewUpdateSchema = z
  .object({
    status: z.enum([
      "SUBMITTED",
      "UNDER_REVIEW",
      "ADDITIONAL_INFORMATION_REQUIRED",
      "SHORTLISTED",
      "ACCEPTED_FOR_NEXT_STEP",
      "REJECTED",
      "WITHDRAWN",
      "ARCHIVED",
    ]),
    reviewerUserId: z.uuid().nullable().optional(),
    internalNote: safeTextSchema.max(2000).optional(),
    applicantMessage: safeTextSchema.max(1000).optional(),
  })
  .strict();
