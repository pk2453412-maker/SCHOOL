export const COMM_CHANNEL_TYPES = [
  "WHATSAPP",
  "EMAIL",
  "SMS",
  "WEB_PUSH",
  "MOBILE_PUSH",
  "IN_APP",
] as const;
export type CommChannelType = (typeof COMM_CHANNEL_TYPES)[number];

export const COMM_PROVIDER_TYPES = [
  "META_WHATSAPP",
  "SMTP_EMAIL",
  "SMS_DLT_GATEWAY",
  "WEB_PUSH_VAPID",
  "MOBILE_FCM_APNS",
  "INTERNAL_IN_APP",
] as const;
export type CommProviderType = (typeof COMM_PROVIDER_TYPES)[number];

export const COMM_ACCOUNT_HEALTH_STATUSES = [
  "UNCONFIGURED",
  "PENDING_VERIFICATION",
  "HEALTHY",
  "DEGRADED",
  "RATE_LIMITED",
  "AUTH_FAILED",
  "PAUSED",
  "DISCONNECTED",
] as const;
export type CommAccountHealthStatus = (typeof COMM_ACCOUNT_HEALTH_STATUSES)[number];

export const COMM_CONSENT_STATUSES = [
  "UNKNOWN",
  "GRANTED",
  "WITHDRAWN",
  "NOT_REQUIRED_UNDER_APPROVED_POLICY",
  "BLOCKED",
] as const;
export type CommConsentStatus = (typeof COMM_CONSENT_STATUSES)[number];

export const COMM_PURPOSES = [
  "EMERGENCY",
  "ATTENDANCE",
  "FEE_FINANCE",
  "EXAM_RESULT",
  "LMS_HOMEWORK",
  "OPERATIONS_TRANSPORT",
  "ANNOUNCEMENT",
  "GENERAL_SUPPORT",
  "PROMOTIONAL",
] as const;
export type CommPurpose = (typeof COMM_PURPOSES)[number];

export const COMM_TEMPLATE_STATUSES = [
  "DRAFT",
  "PENDING_APPROVAL",
  "APPROVED",
  "REJECTED",
  "PAUSED",
  "ARCHIVED",
] as const;
export type CommTemplateStatus = (typeof COMM_TEMPLATE_STATUSES)[number];

export const COMM_CAMPAIGN_STATUSES = [
  "DRAFT",
  "PENDING_APPROVAL",
  "APPROVED",
  "SCHEDULED",
  "DISPATCHING",
  "PAUSED",
  "COMPLETED",
  "PARTIALLY_FAILED",
  "FAILED",
  "CANCELLED",
] as const;
export type CommCampaignStatus = (typeof COMM_CAMPAIGN_STATUSES)[number];

export const COMM_DELIVERY_STATUSES = [
  "PENDING",
  "QUEUED",
  "SENDING",
  "PROVIDER_ACCEPTED",
  "DELIVERED",
  "READ",
  "FAILED",
  "BOUNCED",
  "SUPPRESSED",
  "CANCELLED",
  "EXPIRED",
] as const;
export type CommDeliveryStatus = (typeof COMM_DELIVERY_STATUSES)[number];

export const COMM_FAILURE_CLASSES = [
  "NONE",
  "TRANSIENT",
  "RATE_LIMIT",
  "AUTH_ERROR",
  "PERMANENT_INVALID_RECIPIENT",
  "POLICY_REJECTED",
  "WINDOW_EXPIRED",
  "BUDGET_EXCEEDED",
  "CHANNEL_DISABLED",
] as const;
export type CommFailureClass = (typeof COMM_FAILURE_CLASSES)[number];

export const COMM_CONVERSATION_STATUSES = [
  "OPEN",
  "WAITING_REPLY",
  "PENDING_INTERNAL",
  "RESOLVED",
  "CLOSED",
] as const;
export type CommConversationStatus = (typeof COMM_CONVERSATION_STATUSES)[number];

export const COMM_ANNOUNCEMENT_PRIORITIES = [
  "NORMAL",
  "HIGH",
  "URGENT",
  "EMERGENCY",
] as const;
export type CommAnnouncementPriority = (typeof COMM_ANNOUNCEMENT_PRIORITIES)[number];

export const PROVIDER_EXECUTION_MODES = [
  "DISABLED",
  "SANDBOX_SIMULATED",
  "LIVE_EXTERNAL",
] as const;
export type ProviderExecutionMode = (typeof PROVIDER_EXECUTION_MODES)[number];

export interface ProviderCapabilities {
  canSendText: boolean;
  canSendTemplates: boolean;
  canReceiveReplies: boolean;
  supportsDeliveryReceipts: boolean;
  supportsReadReceipts: boolean;
  supportsAttachments: boolean;
  supportsInteractiveButtons: boolean;
  supportsCostReporting: boolean;
  requiresTemplateOutsideWindow: boolean;
  requiresDltRegistration: boolean;
}

export interface ProviderHealth {
  ok: boolean;
  status: CommAccountHealthStatus;
  executionMode: ProviderExecutionMode;
  checkedAtIso: string;
  message: string;
  diagnostics?: Record<string, string | number | boolean>;
}

export interface SendMessageInput {
  schoolId: string;
  messageId: string;
  idempotencyKey: string;
  channel: CommChannelType;
  purpose: CommPurpose;
  recipientAddress: string;
  recipientName?: string;
  subject?: string;
  bodyText: string;
  bodyHtml?: string;
  templateCode?: string;
  templateLanguage?: string;
  templateVariables?: Record<string, string>;
  attachments?: Array<{
    fileAssetId?: string;
    fileName: string;
    mimeType: string;
    sizeBytes: number;
    urlOrPath?: string;
  }>;
  metadata?: Record<string, string>;
}

export interface SendMessageResult {
  accepted: boolean;
  simulated: boolean;
  providerMessageId: string | null;
  status: CommDeliveryStatus;
  failureClass: CommFailureClass;
  errorCode?: string;
  errorMessage?: string;
  estimatedCostMinor?: number;
  currency?: string;
  rawSummary?: Record<string, string | number | boolean | null>;
}

export interface WebhookInput {
  headers: Record<string, string | undefined>;
  rawBody: string;
  query?: Record<string, string | undefined>;
  endpointId: string;
}

export interface VerifiedWebhook {
  verified: boolean;
  reason?: string;
  providerAccountExternalId?: string;
  phoneNumberExternalId?: string;
  challengeResponse?: string;
}

export interface NormalizedMessageEvent {
  providerEventId: string;
  providerMessageId?: string;
  eventType:
    | "INBOUND_MESSAGE"
    | "STATUS_UPDATE"
    | "TEMPLATE_UPDATE"
    | "BOUNCE"
    | "COMPLAINT"
    | "UNKNOWN";
  occurredAtIso: string;
  deliveryStatus?: CommDeliveryStatus;
  failureClass?: CommFailureClass;
  senderAddress?: string;
  recipientAddress?: string;
  textBody?: string;
  providerAccountExternalId?: string;
  phoneNumberExternalId?: string;
  templateName?: string;
  templateStatus?: CommTemplateStatus;
  errorCode?: string;
  errorDetail?: string;
  rawSummary: Record<string, string | number | boolean | null>;
}

export interface CommunicationProvider {
  readonly providerType: CommProviderType;
  readonly channel: CommChannelType;
  getCapabilities(): ProviderCapabilities;
  validateConfiguration(): Promise<ProviderHealth>;
  sendMessage(input: SendMessageInput): Promise<SendMessageResult>;
  verifyWebhook(input: WebhookInput): Promise<VerifiedWebhook>;
  normalizeEvent(input: unknown): NormalizedMessageEvent[];
}
