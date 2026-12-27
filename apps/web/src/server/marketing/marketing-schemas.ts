import { z } from "zod";

export const salesLeadStatuses = [
  "NEW",
  "ASSIGNED",
  "CONTACTED",
  "QUALIFIED",
  "DEMO_REQUESTED",
  "DEMO_SCHEDULED",
  "DEMO_COMPLETED",
  "PROPOSAL_SENT",
  "NEGOTIATION",
  "WON",
  "LOST",
  "ON_HOLD",
] as const;

export type SalesLeadStatusValue = (typeof salesLeadStatuses)[number];

export const allowedSalesTransitions: Record<SalesLeadStatusValue, readonly SalesLeadStatusValue[]> = {
  NEW: ["ASSIGNED", "CONTACTED", "QUALIFIED", "DEMO_REQUESTED", "ON_HOLD", "LOST"],
  ASSIGNED: ["CONTACTED", "QUALIFIED", "DEMO_REQUESTED", "DEMO_SCHEDULED", "ON_HOLD", "LOST"],
  CONTACTED: ["QUALIFIED", "DEMO_REQUESTED", "DEMO_SCHEDULED", "PROPOSAL_SENT", "ON_HOLD", "LOST"],
  QUALIFIED: ["DEMO_REQUESTED", "DEMO_SCHEDULED", "PROPOSAL_SENT", "NEGOTIATION", "ON_HOLD", "LOST"],
  DEMO_REQUESTED: ["ASSIGNED", "DEMO_SCHEDULED", "CONTACTED", "ON_HOLD", "LOST"],
  DEMO_SCHEDULED: ["DEMO_COMPLETED", "CONTACTED", "ON_HOLD", "LOST"],
  DEMO_COMPLETED: ["PROPOSAL_SENT", "NEGOTIATION", "WON", "LOST", "ON_HOLD"],
  PROPOSAL_SENT: ["NEGOTIATION", "WON", "LOST", "ON_HOLD"],
  NEGOTIATION: ["WON", "LOST", "ON_HOLD"],
  WON: [],
  LOST: ["CONTACTED", "QUALIFIED"],
  ON_HOLD: ["ASSIGNED", "CONTACTED", "QUALIFIED", "DEMO_REQUESTED", "LOST"],
};

export function assertValidSalesTransition(
  current: SalesLeadStatusValue,
  next: SalesLeadStatusValue,
): void {
  if (current === next) return;
  const allowed = allowedSalesTransitions[current] ?? [];
  if (!allowed.includes(next)) {
    throw new Error(`Invalid sales pipeline transition from ${current} to ${next}`);
  }
}

export const marketingContentStatuses = [
  "DRAFT",
  "IN_REVIEW",
  "APPROVED",
  "SCHEDULED",
  "PUBLISHED",
  "ARCHIVED",
] as const;

export const demoRequirementOptions = [
  "school-erp",
  "website-builder",
  "mobile-apps",
  "attendance",
  "finance",
  "lms",
  "complete-platform",
  "other",
] as const;

export const demoRequestInputSchema = z
  .object({
    contactName: z.string().trim().min(2, "Full name is required").max(120),
    email: z.string().trim().email("Enter a valid work email").max(254),
    phone: z.string().trim().min(7, "Enter a valid contact number").max(32),
    contactRole: z.string().trim().min(2, "Role or designation is required").max(80),
    schoolName: z.string().trim().min(2, "School name is required").max(160),
    city: z.string().trim().min(2, "City is required").max(80),
    stateProvince: z.string().trim().min(2, "State is required").max(80),
    schoolType: z.string().trim().max(60).optional(),
    estimatedStudentCount: z.coerce.number().int().min(10).max(100000).optional(),
    estimatedBranches: z.coerce.number().int().min(1).max(500).default(1),
    productInterests: z
      .array(z.enum(demoRequirementOptions))
      .min(1, "Select at least one requirement"),
    selectedPlanCode: z.string().trim().max(60).optional(),
    selectedTemplateSlug: z.string().trim().max(80).optional(),
    existingSoftware: z.string().trim().max(120).optional(),
    preferredContactMethod: z.enum(["EMAIL", "PHONE", "WHATSAPP_INQUIRY"]).default("EMAIL"),
    preferredConsultationDate: z.string().trim().max(40).optional(),
    notes: z.string().trim().max(1500).optional(),
    leadSource: z.string().trim().min(2).max(64).default("demo-booking"),
    partnerReferralCode: z.string().trim().regex(/^[A-Za-z0-9-]{4,24}$/).optional(),
    sourcePage: z.string().trim().min(1).max(200).default("/book-demo"),
    utmSource: z.string().trim().max(80).optional(),
    utmMedium: z.string().trim().max(80).optional(),
    utmCampaign: z.string().trim().max(120).optional(),
    utmContent: z.string().trim().max(120).optional(),
    privacyNoticeAccepted: z
      .boolean()
      .refine((v) => v === true, "Acknowledge the consultation privacy notice to submit"),
    promotionalConsent: z.boolean().default(false),
    idempotencyKey: z.string().trim().min(8).max(128).optional(),
    /** Invisible honeypot spam trap; must stay empty */
    companyWebsiteTrap: z.string().max(0).optional(),
  })
  .strict();

export const contactInquiryInputSchema = z
  .object({
    inquiryCategory: z.enum([
      "product-inquiry",
      "website-inquiry",
      "mobile-inquiry",
      "pricing-consultation",
      "school-group-inquiry",
      "general-company",
    ]),
    contactName: z.string().trim().min(2, "Full name is required").max(120),
    email: z.string().trim().email("Enter a valid email address").max(254),
    phone: z.string().trim().min(7, "Enter a valid phone number").max(32),
    contactRole: z.string().trim().min(2).max(80).default("School Leader"),
    schoolName: z.string().trim().min(2, "Institution name is required").max(160),
    city: z.string().trim().max(80).default("Unspecified"),
    stateProvince: z.string().trim().max(80).default("Unspecified"),
    estimatedBranches: z.coerce.number().int().min(1).max(500).default(1),
    message: z.string().trim().min(10, "Please share brief details of your inquiry").max(1500),
    sourcePage: z.string().trim().max(200).default("/contact"),
    partnerReferralCode: z.string().trim().regex(/^[A-Za-z0-9-]{4,24}$/).optional(),
    privacyNoticeAccepted: z
      .boolean()
      .refine((v) => v === true, "Acknowledge the consultation privacy notice to submit"),
    promotionalConsent: z.boolean().default(false),
    idempotencyKey: z.string().trim().min(8).max(128).optional(),
    companyWebsiteTrap: z.string().max(0).optional(),
  })
  .strict();

export const leadAssignSchema = z
  .object({
    assignedToUserId: z.string().uuid(),
    previousAssignee: z.string().uuid().nullable().optional(),
    requirePartner: z.boolean().optional(),
    note: z.string().trim().max(500).optional(),
  })
  .strict();

export const salesFollowUpTypes = [
  "CALL",
  "EMAIL",
  "MEETING",
  "DEMO_FOLLOW_UP",
  "PROPOSAL_REVIEW",
  "ONBOARDING_CHECK",
] as const;

export type SalesFollowUpTypeValue = (typeof salesFollowUpTypes)[number];

export const salesFollowUpPriorities = ["LOW", "MEDIUM", "HIGH", "URGENT"] as const;
export type SalesFollowUpPriorityValue = (typeof salesFollowUpPriorities)[number];

export const salesFollowUpStatuses = ["PENDING", "COMPLETED", "CANCELLED"] as const;
export type SalesFollowUpStatusValue = (typeof salesFollowUpStatuses)[number];

export const leadCreateSchema = z
  .object({
    draftId: z.uuid().optional(),
    draftOwner: z.uuid().optional(),
    followUpDueAt: z.iso.datetime().optional(),
    inquiryType: z
      .enum([
        "DEMO_REQUEST",
        "CONTACT_INQUIRY",
        "PRICING_CONSULTATION",
        "TEMPLATE_INQUIRY",
        "SCHOOL_GROUP",
      ])
      .default("CONTACT_INQUIRY"),
    contactName: z.string().trim().min(2, "Enter at least two characters for the contact name").max(120).or(z.literal("")).default(""),
    email: z.string().trim().email("Enter a valid contact email").max(254).or(z.literal("")).default(""),
    phone: z.string().trim().min(7, "Enter a valid phone number").max(32)
      .refine((value) => value.replace(/\D/g, "").length >= 7, "Enter at least seven digits for the phone number"),
    contactRole: z.string().trim().min(2, "Enter at least two characters for the contact role").max(80).or(z.literal("")).default(""),
    schoolName: z.string().trim().min(2, "School name is required").max(160),
    city: z.string().trim().min(2, "City is required").max(80),
    stateProvince: z.string().trim().min(2, "Enter at least two characters for the state").max(80).or(z.literal("")).default(""),
    schoolType: z.string().trim().max(60).optional(),
    estimatedStudentCount: z.coerce.number().int().min(10).max(100000).optional(),
    estimatedBranches: z.coerce.number().int().min(1).max(500).default(1),
    productInterests: z
      .array(z.enum(demoRequirementOptions))
      .min(1, "Select at least one requirement")
      .default(["school-erp"]),
    selectedPlanCode: z.string().trim().max(60).optional(),
    selectedTemplateSlug: z.string().trim().max(80).optional(),
    existingSoftware: z.string().trim().max(120).optional(),
    preferredContactMethod: z.enum(["EMAIL", "PHONE", "WHATSAPP_INQUIRY"]).default("EMAIL"),
    leadSource: z.string().trim().min(2).max(64).default("outbound-sales"),
    notes: z.string().trim().max(1500).optional(),
    assignedToUserId: z.string().uuid().optional(),
  })
  .strict();

export const leadUpdateSchema = z
  .object({
    expectedStatus: z.enum(salesLeadStatuses).optional(),
    status: z.enum(salesLeadStatuses).optional(),
    lostReason: z.string().trim().max(500).optional(),
    note: z.string().trim().max(1500).optional(),
    followUpTitle: z.string().trim().max(200).optional(),
    followUpDueAt: z.string().trim().max(40).optional(),
    followUpType: z.enum(salesFollowUpTypes).optional(),
    followUpPriority: z.enum(salesFollowUpPriorities).optional(),
    contactName: z.string().trim().min(2).max(120).optional(),
    email: z.string().trim().email().max(254).or(z.literal("")).optional(),
    phone: z.string().trim().min(7).max(32).optional(),
    contactRole: z.string().trim().min(2).max(80).optional(),
    city: z.string().trim().min(2).max(80).optional(),
    stateProvince: z.string().trim().min(2).max(80).optional(),
    schoolType: z.string().trim().max(60).nullable().optional(),
    estimatedStudentCount: z.coerce.number().int().min(10).max(100000).nullable().optional(),
    estimatedBranches: z.coerce.number().int().min(1).max(500).optional(),
    productInterests: z.array(z.enum(demoRequirementOptions)).min(1).optional(),
    selectedPlanCode: z.string().trim().max(60).nullable().optional(),
    selectedTemplateSlug: z.string().trim().max(80).nullable().optional(),
    existingSoftware: z.string().trim().max(120).nullable().optional(),
    preferredContactMethod: z.enum(["EMAIL", "PHONE", "WHATSAPP_INQUIRY"]).optional(),
    notes: z.string().trim().max(1500).nullable().optional(),
  })
  .strict();

export const salesProspectStages = [
  "QUALIFIED",
  "DEMO_SCHEDULED",
  "DEMO_COMPLETED",
  "PROPOSAL_SENT",
  "NEGOTIATION",
  "WON",
  "LOST",
  "ON_HOLD",
] as const;

export type SalesProspectStageValue = (typeof salesProspectStages)[number];

export const allowedProspectTransitions: Record<
  SalesProspectStageValue,
  readonly SalesProspectStageValue[]
> = {
  QUALIFIED: ["DEMO_SCHEDULED", "DEMO_COMPLETED", "PROPOSAL_SENT", "NEGOTIATION", "ON_HOLD", "LOST"],
  DEMO_SCHEDULED: ["DEMO_COMPLETED", "PROPOSAL_SENT", "NEGOTIATION", "ON_HOLD", "LOST"],
  DEMO_COMPLETED: ["PROPOSAL_SENT", "NEGOTIATION", "WON", "ON_HOLD", "LOST"],
  PROPOSAL_SENT: ["NEGOTIATION", "WON", "ON_HOLD", "LOST"],
  NEGOTIATION: ["WON", "PROPOSAL_SENT", "ON_HOLD", "LOST"],
  WON: [],
  LOST: ["QUALIFIED"],
  ON_HOLD: ["QUALIFIED", "DEMO_SCHEDULED", "PROPOSAL_SENT", "NEGOTIATION", "LOST"],
};

export function assertValidProspectTransition(
  current: SalesProspectStageValue,
  next: SalesProspectStageValue,
): void {
  if (current === next) return;
  const allowed = allowedProspectTransitions[current] ?? [];
  if (!allowed.includes(next)) {
    throw new Error(`Invalid prospect stage transition from ${current} to ${next}`);
  }
}

export const prospectConvertSchema = z
  .object({
    requirementsSummary: z.string().trim().max(2000).optional(),
    targetTimeline: z.string().trim().max(80).optional(),
    notes: z.string().trim().max(2000).optional(),
  })
  .strict();

export const prospectUpdateSchema = z
  .object({
    stage: z.enum(salesProspectStages).optional(),
    requirementsSummary: z.string().trim().max(2000).nullable().optional(),
    estimatedStudentCount: z.coerce.number().int().min(10).max(100000).nullable().optional(),
    estimatedBranches: z.coerce.number().int().min(1).max(500).optional(),
    productInterests: z.array(z.enum(demoRequirementOptions)).min(1).optional(),
    selectedPlanCode: z.string().trim().max(60).nullable().optional(),
    selectedTemplateSlug: z.string().trim().max(80).nullable().optional(),
    targetTimeline: z.string().trim().max(80).nullable().optional(),
    notes: z.string().trim().max(2000).nullable().optional(),
    activityNote: z.string().trim().max(1500).optional(),
    lostReason: z.string().trim().max(500).optional(),
  })
  .strict();

export const salesDemoStatuses = [
  "REQUESTED",
  "PENDING_CONFIRMATION",
  "CONFIRMED",
  "COMPLETED",
  "CANCELLED",
  "RESCHEDULED",
] as const;

export type SalesDemoStatusValue = (typeof salesDemoStatuses)[number];

export const salesDemoTypes = [
  "PLATFORM_WALKTHROUGH",
  "ERP_DEEP_DIVE",
  "WEBSITE_BUILDER",
  "MOBILE_APPS",
  "MULTI_BRANCH",
] as const;

export type SalesDemoTypeValue = (typeof salesDemoTypes)[number];

export const allowedDemoTransitions: Record<
  SalesDemoStatusValue,
  readonly SalesDemoStatusValue[]
> = {
  REQUESTED: ["PENDING_CONFIRMATION", "CONFIRMED", "RESCHEDULED", "CANCELLED"],
  PENDING_CONFIRMATION: ["CONFIRMED", "RESCHEDULED", "CANCELLED"],
  CONFIRMED: ["COMPLETED", "RESCHEDULED", "CANCELLED"],
  RESCHEDULED: ["CONFIRMED", "COMPLETED", "CANCELLED"],
  COMPLETED: [],
  CANCELLED: ["PENDING_CONFIRMATION", "RESCHEDULED"],
};

export function assertValidDemoTransition(
  current: SalesDemoStatusValue,
  next: SalesDemoStatusValue,
): void {
  if (current === next) return;
  const allowed = allowedDemoTransitions[current] ?? [];
  if (!allowed.includes(next)) {
    throw new Error(`Invalid demo status transition from ${current} to ${next}`);
  }
}

export function isValidIanaTimezone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat("en", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

export const demoCreateSchema = z
  .object({
    leadId: z.string().uuid(),
    demoType: z.enum(salesDemoTypes).default("PLATFORM_WALKTHROUGH"),
    requestedDate: z.string().trim().max(40).optional(),
    preferredTimeSlot: z.string().trim().max(60).optional(),
    timezone: z
      .string()
      .trim()
      .min(1)
      .max(64)
      .default("Asia/Kolkata")
      .refine(isValidIanaTimezone, "Invalid IANA timezone"),
    confirmedAt: z.string().trim().max(40).optional(),
    requirementsSummary: z.string().trim().max(1500).optional(),
    notes: z.string().trim().max(2000).optional(),
  })
  .strict();

export const demoUpdateSchema = z
  .object({
    status: z.enum(salesDemoStatuses).optional(),
    demoType: z.enum(salesDemoTypes).optional(),
    requestedDate: z.string().trim().max(40).nullable().optional(),
    preferredTimeSlot: z.string().trim().max(60).nullable().optional(),
    timezone: z
      .string()
      .trim()
      .min(1)
      .max(64)
      .refine(isValidIanaTimezone, "Invalid IANA timezone")
      .optional(),
    confirmedAt: z.string().trim().max(40).nullable().optional(),
    cancellationReason: z.string().trim().max(500).nullable().optional(),
    requirementsSummary: z.string().trim().max(1500).nullable().optional(),
    notes: z.string().trim().max(2000).nullable().optional(),
    outcomeSummary: z.string().trim().max(2000).nullable().optional(),
  })
  .strict();

export const followUpCreateSchema = z
  .object({
    leadId: z.string().uuid(),
    title: z.string().trim().min(3, "Follow-up title is required").max(240),
    followUpType: z.enum(salesFollowUpTypes).default("CALL"),
    priority: z.enum(salesFollowUpPriorities).default("MEDIUM"),
    dueAt: z.string().trim().min(10, "Follow-up date is required").max(40),
    notes: z.string().trim().max(1000).optional(),
  })
  .strict();

export const followUpUpdateSchema = z
  .object({
    status: z.enum(salesFollowUpStatuses).optional(),
    title: z.string().trim().min(3).max(240).optional(),
    followUpType: z.enum(salesFollowUpTypes).optional(),
    priority: z.enum(salesFollowUpPriorities).optional(),
    dueAt: z.string().trim().max(40).optional(),
    notes: z.string().trim().max(1000).nullable().optional(),
    outcomeNotes: z.string().trim().max(1000).nullable().optional(),
  })
  .strict();

export const salesOnboardingStages = [
  "REQUIREMENTS_RECORDED",
  "SCHOOL_INFO_COLLECTED",
  "ADMINISTRATIVE_REVIEW",
  "PROVISIONING_PENDING",
  "SCHOOL_CONFIGURATION",
  "WEBSITE_PREPARATION",
  "TRAINING",
  "IMPLEMENTATION_COMPLETED",
] as const;

export type SalesOnboardingStageValue = (typeof salesOnboardingStages)[number];

export const SALES_EXECUTIVE_ONBOARDING_STAGES: readonly SalesOnboardingStageValue[] = [
  "REQUIREMENTS_RECORDED",
  "SCHOOL_INFO_COLLECTED",
  "ADMINISTRATIVE_REVIEW",
  "PROVISIONING_PENDING",
];

export const OPERATIONAL_ONBOARDING_STAGES: readonly SalesOnboardingStageValue[] = [
  "SCHOOL_CONFIGURATION",
  "WEBSITE_PREPARATION",
  "TRAINING",
  "IMPLEMENTATION_COMPLETED",
];

export const allowedOnboardingTransitions: Record<
  SalesOnboardingStageValue,
  readonly SalesOnboardingStageValue[]
> = {
  REQUIREMENTS_RECORDED: ["SCHOOL_INFO_COLLECTED", "ADMINISTRATIVE_REVIEW"],
  SCHOOL_INFO_COLLECTED: ["REQUIREMENTS_RECORDED", "ADMINISTRATIVE_REVIEW", "PROVISIONING_PENDING"],
  ADMINISTRATIVE_REVIEW: ["SCHOOL_INFO_COLLECTED", "PROVISIONING_PENDING", "SCHOOL_CONFIGURATION"],
  PROVISIONING_PENDING: ["ADMINISTRATIVE_REVIEW", "SCHOOL_CONFIGURATION"],
  SCHOOL_CONFIGURATION: ["WEBSITE_PREPARATION", "TRAINING", "IMPLEMENTATION_COMPLETED"],
  WEBSITE_PREPARATION: ["TRAINING", "IMPLEMENTATION_COMPLETED"],
  TRAINING: ["IMPLEMENTATION_COMPLETED"],
  IMPLEMENTATION_COMPLETED: [],
};

export function assertValidSalesOnboardingTransition(
  current: SalesOnboardingStageValue,
  next: SalesOnboardingStageValue,
  canProvisionSchools: boolean,
): void {
  if (current === next) return;
  if (!canProvisionSchools && OPERATIONAL_ONBOARDING_STAGES.includes(next)) {
    throw new Error(
      `Stage ${next} is managed by Platform Operations / Super Admin after provisioning authorization.`,
    );
  }
  const allowed = allowedOnboardingTransitions[current] ?? [];
  if (!allowed.includes(next)) {
    throw new Error(`Invalid onboarding stage transition from ${current} to ${next}`);
  }
}

export const onboardingRequirementsSchema = z
  .object({
    documentsUrl: z.url({ protocol: /^https$/ }).max(800).nullish(),
    educationBoard: z.string().trim().max(120).optional(),
    schoolType: z.string().trim().max(60).optional(),
    estimatedStudentCount: z.coerce.number().int().min(10).max(100000).optional(),
    estimatedBranches: z.coerce.number().int().min(1).max(500).default(1),
    selectedPlanCode: z.string().trim().max(60).optional(),
    selectedTemplateSlug: z.string().trim().max(80).optional(),
    preferredTimezone: z.string().trim().max(64).default("Asia/Kolkata"),
    preferredDomainNote: z.string().trim().max(160).optional(),
    modulesRequested: z.array(z.enum(demoRequirementOptions)).default(["school-erp"]),
  })
  .strict();

export const onboardingChecklistSchema = z
  .object({
    discoveryNotesVerified: z.boolean().default(false),
    schoolProfileCollected: z.boolean().default(false),
    campusStructureConfirmed: z.boolean().default(false),
    planAndModulesConfirmed: z.boolean().default(false),
    websiteTemplateSelected: z.boolean().default(false),
    primaryContactVerified: z.boolean().default(false),
    handoffPacketReviewed: z.boolean().default(false),
  })
  .strict();

export const onboardingCreateSchema = z
  .object({
    leadId: z.string().uuid(),
    pendingRequirements: z.string().trim().max(1500).optional(),
    notes: z.string().trim().max(2000).optional(),
    requirements: onboardingRequirementsSchema.optional(),
  })
  .strict();

export const onboardingUpdateSchema = z
  .object({
    stage: z.enum(salesOnboardingStages).optional(),
    requirements: onboardingRequirementsSchema.partial().optional(),
    checklist: onboardingChecklistSchema.partial().optional(),
    pendingRequirements: z.string().trim().max(1500).nullable().optional(),
    notes: z.string().trim().max(2000).nullable().optional(),
    activityNote: z.string().trim().max(1000).optional(),
  })
  .strict();

export const salesAnalyticsPresets = [
  "7d",
  "30d",
  "current_month",
  "previous_month",
  "custom",
] as const;

export const salesAnalyticsQuerySchema = z
  .object({
    preset: z.enum(salesAnalyticsPresets).default("30d"),
    dateFrom: z.string().trim().max(40).optional(),
    dateTo: z.string().trim().max(40).optional(),
    leadSource: z.string().trim().max(64).optional(),
    status: z.enum(salesLeadStatuses).optional(),
  })
  .strict();

export function sanitizeSalesText(raw: string): string {
  return sanitizeMarketingContent(raw).replaceAll("\0", "").trim();
}

export const marketingArticleUpsertSchema = z
  .object({
    slug: z.string().trim().min(3).max(200).regex(/^[a-z0-9-]+$/),
    articleKind: z
      .enum(["RESOURCE", "HELP", "ANNOUNCEMENT", "DOC", "CHANGELOG", "ACADEMY"])
      .default("RESOURCE"),
    categorySlug: z.string().trim().min(2).max(80),
    title: z.string().trim().min(4).max(240),
    subtitle: z.string().trim().max(320).optional(),
    summary: z.string().trim().min(10).max(500),
    bodyMarkdown: z.string().trim().min(20).max(50000),
    authorByline: z.string().trim().min(2).max(120).default("Arclivo Editorial Team"),
    readingMinutes: z.coerce.number().int().min(1).max(60).default(5),
    relatedProductRoutes: z.array(z.string().trim().max(120)).max(6).default([]),
    featured: z.boolean().default(false),
    changeSummary: z.string().trim().max(300).optional(),
  })
  .strict();

export function sanitizeMarketingContent(raw: string): string {
  return raw
    .replace(/<\s*script[^>]*>[\s\S]*?<\s*\/\s*script\s*>/gi, "")
    .replace(/<\s*iframe[^>]*>[\s\S]*?<\s*\/\s*iframe\s*>/gi, "")
    .replace(/<\s*object[^>]*>[\s\S]*?<\s*\/\s*object\s*>/gi, "")
    .replace(/\bon[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/javascript\s*:/gi, "");
}
