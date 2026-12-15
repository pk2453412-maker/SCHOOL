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
    note: z.string().trim().max(500).optional(),
  })
  .strict();

export const leadUpdateSchema = z
  .object({
    status: z.enum(salesLeadStatuses).optional(),
    lostReason: z.string().trim().max(500).optional(),
    note: z.string().trim().max(1500).optional(),
    followUpTitle: z.string().trim().max(200).optional(),
    followUpDueAt: z.string().trim().max(40).optional(),
  })
  .strict();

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
