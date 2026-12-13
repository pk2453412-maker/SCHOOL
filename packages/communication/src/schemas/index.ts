import { z } from "zod";
import {
  COMM_ANNOUNCEMENT_PRIORITIES,
  COMM_CHANNEL_TYPES,
  COMM_CONSENT_STATUSES,
  COMM_CONVERSATION_STATUSES,
  COMM_PROVIDER_TYPES,
  COMM_PURPOSES,
  COMM_TEMPLATE_STATUSES,
} from "../types/index.js";

const CRLF_REGEX = /[\r\n]/;

export function assertNoHeaderInjection(value: string, fieldName = "header"): string {
  if (CRLF_REGEX.test(value)) {
    throw new Error(`Invalid characters (CR/LF) detected in ${fieldName}`);
  }
  return value;
}

export function normalizePhoneE164(raw: string, defaultCountryCode = "+91"): string {
  const trimmed = raw.trim();
  if (!trimmed) {
    throw new Error("Phone number cannot be empty");
  }
  const hasPlus = trimmed.startsWith("+");
  const digits = trimmed.replace(/\D/g, "");
  if (digits.length < 7 || digits.length > 15) {
    throw new Error(`Phone number length out of E.164 bounds (${digits.length} digits)`);
  }
  if (hasPlus) {
    return `+${digits}`;
  }
  if (digits.length === 10 && defaultCountryCode.startsWith("+")) {
    return `${defaultCountryCode}${digits}`;
  }
  return `+${digits}`;
}

export function normalizeEmailAddress(raw: string): string {
  assertNoHeaderInjection(raw, "email");
  return raw.trim().toLowerCase();
}

export const safeHeaderStringSchema = z
  .string()
  .trim()
  .min(1)
  .max(255)
  .refine((v: string) => !CRLF_REGEX.test(v), "Header values must not contain newline characters");

export const commChannelSchema = z.enum(COMM_CHANNEL_TYPES);
export const commProviderSchema = z.enum(COMM_PROVIDER_TYPES);
export const commConsentStatusSchema = z.enum(COMM_CONSENT_STATUSES);
export const commPurposeSchema = z.enum(COMM_PURPOSES);
export const commTemplateStatusSchema = z.enum(COMM_TEMPLATE_STATUSES);
export const commConversationStatusSchema = z.enum(COMM_CONVERSATION_STATUSES);
export const commAnnouncementPrioritySchema = z.enum(COMM_ANNOUNCEMENT_PRIORITIES);

export const whatsappConfigSchema = z.object({
  wabaId: z.string().trim().min(4).max(64),
  phoneNumberId: z.string().trim().min(4).max(64),
  displayPhoneNumber: z.string().trim().min(6).max(32),
  businessName: safeHeaderStringSchema.max(120),
  graphApiVersion: z
    .string()
    .trim()
    .regex(/^v\d+\.\d+$/, "Graph API version must match v21.0 format")
    .default("v21.0"),
  accessToken: z.string().trim().min(12).max(2048).optional(),
  appSecret: z.string().trim().min(8).max(512).optional(),
  webhookVerifyToken: z.string().trim().min(8).max(256).optional(),
  simulateSandbox: z.boolean().default(true),
});

export const smtpConfigSchema = z.object({
  host: safeHeaderStringSchema.max(255),
  port: z.number().int().min(1).max(65535).default(587),
  secure: z.boolean().default(false),
  requireTls: z.boolean().default(true),
  username: safeHeaderStringSchema.max(255).optional(),
  password: z.string().min(1).max(1024).optional(),
  fromEmail: z.email().refine((v: string) => !CRLF_REGEX.test(v), "Invalid sender email"),
  fromName: safeHeaderStringSchema.max(120),
  replyToEmail: z
    .email()
    .refine((v: string) => !CRLF_REGEX.test(v), "Invalid reply-to email")
    .optional(),
  spfConfigured: z.boolean().default(false),
  dkimConfigured: z.boolean().default(false),
  dmarcConfigured: z.boolean().default(false),
  simulateLocalCapture: z.boolean().default(true),
});

export const smsDltConfigSchema = z.object({
  providerName: safeHeaderStringSchema.max(80).default("INDIA_DLT_GATEWAY"),
  apiEndpoint: z.url().optional(),
  apiKey: z.string().min(8).max(1024).optional(),
  dltEntityId: z.string().trim().regex(/^\d{10,25}$/, "DLT Entity ID must be 10-25 digits").optional(),
  dltSenderHeader: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9]{3,11}$/, "DLT header must be 3-11 alphanumeric chars")
    .optional(),
  enabled: z.boolean().default(false),
  simulateSandbox: z.boolean().default(false),
});

export const webPushSubscribeSchema = z.object({
  endpoint: z.url().refine((u: string) => u.startsWith("https://"), "Push endpoint must use HTTPS"),
  keys: z.object({
    p256dh: z.string().trim().min(16).max(512),
    auth: z.string().trim().min(8).max(256),
  }),
  deviceLabel: z.string().trim().max(120).optional(),
});

export const consentUpdateSchema = z.object({
  contactEndpointId: z.uuid(),
  channel: commChannelSchema,
  purpose: commPurposeSchema,
  status: commConsentStatusSchema,
  source: z.string().trim().min(2).max(120),
  policyVersion: z.string().trim().min(1).max(40).default("v1"),
  evidenceNote: z.string().trim().max(500).optional(),
});

export const templateInputSchema = z.object({
  code: z
    .string()
    .trim()
    .min(3)
    .max(80)
    .regex(/^[a-z0-9_.-]+$/i, "Template code must use alphanumeric, _, ., or -"),
  name: z.string().trim().min(3).max(160),
  channel: commChannelSchema,
  purpose: commPurposeSchema,
  language: z.string().trim().min(2).max(16).default("en"),
  subject: safeHeaderStringSchema.max(240).optional(),
  bodyText: z.string().trim().min(1).max(8000),
  bodyHtml: z.string().max(32000).optional(),
  footerText: z.string().trim().max(240).optional(),
  variables: z.array(z.string().trim().regex(/^[a-zA-Z0-9_]+$/)).max(30).default([]),
  whatsappCategory: z.enum(["UTILITY", "AUTHENTICATION", "MARKETING"]).optional(),
  dltTemplateId: z.string().trim().regex(/^\d{10,25}$/).optional(),
  isSystemDefault: z.boolean().default(false),
});

export const createCampaignSchema = z.object({
  title: z.string().trim().min(3).max(160),
  purpose: commPurposeSchema,
  channel: commChannelSchema,
  templateId: z.uuid().optional(),
  templateVersionId: z.uuid().optional(),
  subject: safeHeaderStringSchema.max(240).optional(),
  bodyText: z.string().trim().min(1).max(8000),
  recipientGroupIds: z.array(z.uuid()).max(25).default([]),
  targetFilters: z
    .object({
      scope: z
        .enum([
          "WHOLE_SCHOOL",
          "BRANCH",
          "CLASS",
          "SECTION",
          "TEACHING_GROUP",
          "DEPARTMENT",
          "TRANSPORT_ROUTE",
          "HOSTEL",
          "CUSTOM_SELECTION",
        ])
        .default("CLASS"),
      branchId: z.uuid().optional(),
      classIds: z.array(z.uuid()).default([]),
      sectionIds: z.array(z.uuid()).default([]),
      studentIds: z.array(z.uuid()).default([]),
      employeeIds: z.array(z.uuid()).default([]),
      guardianOnly: z.boolean().default(true),
      deduplicateMultiChild: z.boolean().default(true),
      requiresStudentContextSplit: z.boolean().default(false),
    })
    .default({
      scope: "CLASS",
      classIds: [],
      sectionIds: [],
      studentIds: [],
      employeeIds: [],
      guardianOnly: true,
      deduplicateMultiChild: true,
      requiresStudentContextSplit: false,
    }),
  scheduledForIso: z.iso.datetime().optional(),
  requiresApproval: z.boolean().optional(),
});

export const inboxReplySchema = z.object({
  conversationId: z.uuid(),
  channel: commChannelSchema,
  bodyText: z.string().trim().min(1).max(4000),
  templateId: z.uuid().optional(),
  isInternalNote: z.boolean().default(false),
  visibility: z.enum(["INTERNAL_STAFF_ONLY"]).optional(),
});

export const announcementInputSchema = z.object({
  title: z.string().trim().min(3).max(200),
  summary: z.string().trim().max(500).optional(),
  bodyMarkdown: z.string().trim().min(3).max(16000),
  priority: commAnnouncementPrioritySchema.default("NORMAL"),
  requiresAcknowledgement: z.boolean().default(false),
  isEmergency: z.boolean().default(false),
  branchId: z.uuid().optional(),
  targetRoles: z.array(z.string().trim().min(2).max(60)).default([]),
  classIds: z.array(z.uuid()).default([]),
  publishAtIso: z.iso.datetime().optional(),
  expiresAtIso: z.iso.datetime().optional(),
});

export const budgetConfigSchema = z.object({
  monthKey: z.string().regex(/^\d{4}-\d{2}$/, "monthKey must be YYYY-MM"),
  currency: z.string().trim().length(3).default("INR"),
  monthlyBudgetMinor: z.number().int().min(0).max(1_000_000_000),
  dailyMessageLimit: z.number().int().min(1).max(1_000_000).default(5000),
  whatsappBudgetMinor: z.number().int().min(0).max(1_000_000_000).optional(),
  smsBudgetMinor: z.number().int().min(0).max(1_000_000_000).optional(),
  emailBudgetMinor: z.number().int().min(0).max(1_000_000_000).optional(),
});
