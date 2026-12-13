import crypto from "node:crypto";
import { assertSafeOutboundHost, verifyWebhookHmacSha256 } from "../../crypto/index.js";
import { getDefaultProviderCapabilities, resolveProviderExecutionMode } from "../../providers/index.js";
import { normalizePhoneE164 } from "../../schemas/index.js";
import type {
  CommunicationProvider,
  NormalizedMessageEvent,
  ProviderCapabilities,
  ProviderHealth,
  SendMessageInput,
  SendMessageResult,
  WebhookInput,
  VerifiedWebhook,
} from "../../types/index.js";

const WHATSAPP_WINDOW_MS = 24 * 60 * 60 * 1000;
const META_GRAPH_ALLOWED_HOSTS = ["graph.facebook.com"];

export interface WhatsAppWindowEvaluation {
  windowOpen: boolean;
  requiresApprovedTemplate: boolean;
  lastInboundAtIso: string | null;
  windowExpiresAtIso: string | null;
  reason: string;
}

export function evaluateWhatsAppWindow(input: {
  lastInboundAt: Date | string | null | undefined;
  now?: Date;
}): WhatsAppWindowEvaluation {
  if (!input.lastInboundAt) {
    return {
      windowOpen: false,
      requiresApprovedTemplate: true,
      lastInboundAtIso: null,
      windowExpiresAtIso: null,
      reason: "No verified inbound WhatsApp user message exists; approved template required.",
    };
  }
  const inboundDate =
    input.lastInboundAt instanceof Date ? input.lastInboundAt : new Date(input.lastInboundAt);
  if (Number.isNaN(inboundDate.getTime())) {
    return {
      windowOpen: false,
      requiresApprovedTemplate: true,
      lastInboundAtIso: null,
      windowExpiresAtIso: null,
      reason: "Invalid inbound timestamp; approved template required.",
    };
  }
  const now = input.now ?? new Date();
  const expiresAt = new Date(inboundDate.getTime() + WHATSAPP_WINDOW_MS);
  const windowOpen = now.getTime() < expiresAt.getTime();
  return {
    windowOpen,
    requiresApprovedTemplate: !windowOpen,
    lastInboundAtIso: inboundDate.toISOString(),
    windowExpiresAtIso: expiresAt.toISOString(),
    reason: windowOpen
      ? "Within verified 24-hour customer service messaging window."
      : "24-hour customer service window expired; approved WhatsApp template required.",
  };
}

export interface WhatsAppProviderOptions {
  wabaId: string;
  phoneNumberId: string;
  displayPhoneNumber: string;
  businessName: string;
  graphApiVersion?: string;
  accessToken?: string;
  appSecret?: string;
  webhookVerifyToken?: string;
  simulateSandbox?: boolean;
  isTemplateApproved?: boolean;
  lastInboundAt?: Date | string | null;
}

export class MetaWhatsAppProvider implements CommunicationProvider {
  readonly providerType = "META_WHATSAPP" as const;
  readonly channel = "WHATSAPP" as const;
  private readonly sandboxCaptured: Array<{ id: string; payload: unknown }> = [];

  constructor(private readonly options: WhatsAppProviderOptions) {}

  getCapabilities(): ProviderCapabilities {
    return getDefaultProviderCapabilities("META_WHATSAPP");
  }

  getSandboxCapturedMessages(): Array<{ id: string; payload: unknown }> {
    return [...this.sandboxCaptured];
  }

  async validateConfiguration(): Promise<ProviderHealth> {
    const hasCoreIds = Boolean(this.options.wabaId && this.options.phoneNumberId);
    const hasToken = Boolean(this.options.accessToken && this.options.accessToken.length >= 12);
    const executionMode = resolveProviderExecutionMode({
      configured: hasCoreIds && (hasToken || this.options.simulateSandbox !== false),
      simulateSandbox: this.options.simulateSandbox,
    });

    if (executionMode === "DISABLED") {
      return {
        ok: false,
        status: "UNCONFIGURED",
        executionMode,
        checkedAtIso: new Date().toISOString(),
        message: "WhatsApp Business Account ID, Phone Number ID, or Access Token is missing.",
      };
    }

    if (executionMode === "SANDBOX_SIMULATED") {
      return {
        ok: true,
        status: "HEALTHY",
        executionMode,
        checkedAtIso: new Date().toISOString(),
        message: `Sandbox Meta WhatsApp simulator ready for ${this.options.displayPhoneNumber}.`,
        diagnostics: {
          wabaId: this.options.wabaId,
          phoneNumberId: this.options.phoneNumberId,
          simulated: true,
        },
      };
    }

    const version = this.options.graphApiVersion ?? "v21.0";
    const endpoint = `https://graph.facebook.com/${version}/${encodeURIComponent(this.options.phoneNumberId)}?fields=verified_name,display_phone_number`;
    assertSafeOutboundHost(endpoint, { allowedHostAllowlist: META_GRAPH_ALLOWED_HOSTS });

    try {
      const response = await fetch(endpoint, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${this.options.accessToken}`,
        },
      });
      if (!response.ok) {
        return {
          ok: false,
          status: response.status === 401 || response.status === 403 ? "AUTH_FAILED" : "DEGRADED",
          executionMode,
          checkedAtIso: new Date().toISOString(),
          message: `Meta Graph API verification failed with HTTP ${response.status}.`,
        };
      }
      return {
        ok: true,
        status: "HEALTHY",
        executionMode,
        checkedAtIso: new Date().toISOString(),
        message: `Verified Meta WhatsApp Cloud API phone number ${this.options.displayPhoneNumber}.`,
      };
    } catch (error) {
      return {
        ok: false,
        status: "DEGRADED",
        executionMode,
        checkedAtIso: new Date().toISOString(),
        message: error instanceof Error ? error.message : "Network verification failure.",
      };
    }
  }

  async sendMessage(input: SendMessageInput): Promise<SendMessageResult> {
    const executionMode = resolveProviderExecutionMode({
      configured: Boolean(this.options.wabaId && this.options.phoneNumberId),
      simulateSandbox: this.options.simulateSandbox,
    });

    if (executionMode === "DISABLED") {
      return {
        accepted: false,
        simulated: false,
        providerMessageId: null,
        status: "FAILED",
        failureClass: "CHANNEL_DISABLED",
        errorMessage: "WhatsApp provider account is not configured.",
      };
    }

    const windowEval = evaluateWhatsAppWindow({
      lastInboundAt: input.metadata?.lastInboundAtIso ?? this.options.lastInboundAt,
    });
    const hasTemplate = Boolean(input.templateCode);

    if (windowEval.requiresApprovedTemplate && !hasTemplate) {
      return {
        accepted: false,
        simulated: executionMode === "SANDBOX_SIMULATED",
        providerMessageId: null,
        status: "FAILED",
        failureClass: "WINDOW_EXPIRED",
        errorCode: "WA_24H_WINDOW_CLOSED",
        errorMessage: windowEval.reason,
      };
    }

    if (hasTemplate && this.options.isTemplateApproved === false) {
      return {
        accepted: false,
        simulated: executionMode === "SANDBOX_SIMULATED",
        providerMessageId: null,
        status: "FAILED",
        failureClass: "POLICY_REJECTED",
        errorCode: "WA_TEMPLATE_NOT_APPROVED",
        errorMessage: `WhatsApp template "${input.templateCode}" is not Meta-approved.`,
      };
    }

    let recipientPhone: string;
    try {
      recipientPhone = normalizePhoneE164(input.recipientAddress);
    } catch (error) {
      return {
        accepted: false,
        simulated: executionMode === "SANDBOX_SIMULATED",
        providerMessageId: null,
        status: "FAILED",
        failureClass: "PERMANENT_INVALID_RECIPIENT",
        errorMessage: error instanceof Error ? error.message : "Invalid WhatsApp recipient phone.",
      };
    }

    const payload = hasTemplate
      ? {
          messaging_product: "whatsapp",
          recipient_type: "individual",
          to: recipientPhone.replace(/^\+/, ""),
          type: "template",
          template: {
            name: input.templateCode,
            language: { code: input.templateLanguage ?? "en" },
            components: [
              {
                type: "body",
                parameters: Object.values(input.templateVariables ?? {}).map((value) => ({
                  type: "text",
                  text: value,
                })),
              },
            ],
          },
        }
      : {
          messaging_product: "whatsapp",
          recipient_type: "individual",
          to: recipientPhone.replace(/^\+/, ""),
          type: "text",
          text: {
            preview_url: false,
            body: input.bodyText,
          },
        };

    if (executionMode === "SANDBOX_SIMULATED") {
      const simId = `wamid.sim.${crypto.createHash("sha256").update(input.idempotencyKey).digest("hex").slice(0, 20)}`;
      this.sandboxCaptured.push({ id: simId, payload });
      return {
        accepted: true,
        simulated: true,
        providerMessageId: simId,
        status: "PROVIDER_ACCEPTED",
        failureClass: "NONE",
        estimatedCostMinor: hasTemplate ? 85 : 0,
        currency: "INR",
        rawSummary: {
          mode: "SANDBOX_SIMULATED",
          phoneNumberId: this.options.phoneNumberId,
          usedTemplate: hasTemplate,
        },
      };
    }

    const version = this.options.graphApiVersion ?? "v21.0";
    const endpoint = `https://graph.facebook.com/${version}/${encodeURIComponent(this.options.phoneNumberId)}/messages`;
    assertSafeOutboundHost(endpoint, { allowedHostAllowlist: META_GRAPH_ALLOWED_HOSTS });

    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${this.options.accessToken}`,
      },
      body: JSON.stringify(payload),
    });

    const json = (await response.json().catch(() => ({}))) as {
      messages?: Array<{ id?: string }>;
      error?: { code?: number; message?: string };
    };

    if (!response.ok) {
      const isAuth = response.status === 401 || response.status === 403;
      const isRate = response.status === 429;
      return {
        accepted: false,
        simulated: false,
        providerMessageId: null,
        status: "FAILED",
        failureClass: isAuth ? "AUTH_ERROR" : isRate ? "RATE_LIMIT" : "TRANSIENT",
        errorCode: json.error?.code ? String(json.error.code) : String(response.status),
        errorMessage: json.error?.message ?? `Meta Graph HTTP ${response.status}`,
      };
    }

    return {
      accepted: true,
      simulated: false,
      providerMessageId: json.messages?.[0]?.id ?? null,
      status: "PROVIDER_ACCEPTED",
      failureClass: "NONE",
      estimatedCostMinor: hasTemplate ? 85 : 0,
      currency: "INR",
      rawSummary: {
        mode: "LIVE_EXTERNAL",
        phoneNumberId: this.options.phoneNumberId,
      },
    };
  }

  async verifyWebhook(input: WebhookInput): Promise<VerifiedWebhook> {
    if (input.query?.["hub.mode"] === "subscribe") {
      const incomingToken = input.query["hub.verify_token"];
      const expectedToken = this.options.webhookVerifyToken;
      if (expectedToken && incomingToken === expectedToken && input.query["hub.challenge"]) {
        return {
          verified: true,
          challengeResponse: input.query["hub.challenge"],
        };
      }
      return {
        verified: false,
        reason: "Invalid Meta webhook hub.verify_token",
      };
    }

    const appSecret = this.options.appSecret;
    if (!appSecret) {
      return {
        verified: false,
        reason: "Meta appSecret is not configured for signature verification.",
      };
    }
    const sigHeader =
      input.headers["x-hub-signature-256"] ?? input.headers["X-Hub-Signature-256"];
    const valid = verifyWebhookHmacSha256(input.rawBody, sigHeader, appSecret);
    if (!valid) {
      return {
        verified: false,
        reason: "Invalid X-Hub-Signature-256 HMAC signature.",
      };
    }

    let phoneNumberExternalId: string | undefined;
    let wabaId: string | undefined;
    try {
      const parsed = JSON.parse(input.rawBody) as {
        entry?: Array<{
          id?: string;
          changes?: Array<{ value?: { metadata?: { phone_number_id?: string } } }>;
        }>;
      };
      wabaId = parsed.entry?.[0]?.id;
      phoneNumberExternalId = parsed.entry?.[0]?.changes?.[0]?.value?.metadata?.phone_number_id;
    } catch {
      return { verified: false, reason: "Malformed JSON webhook body." };
    }

    if (phoneNumberExternalId && phoneNumberExternalId !== this.options.phoneNumberId) {
      return {
        verified: false,
        reason: "Webhook phone_number_id does not match the school provider account binding.",
      };
    }

    return {
      verified: true,
      providerAccountExternalId: wabaId ?? this.options.wabaId,
      phoneNumberExternalId: phoneNumberExternalId ?? this.options.phoneNumberId,
    };
  }

  normalizeEvent(input: unknown): NormalizedMessageEvent[] {
    const events: NormalizedMessageEvent[] = [];
    if (!input || typeof input !== "object") {
      return events;
    }
    const payload = input as {
      entry?: Array<{
        id?: string;
        changes?: Array<{
          field?: string;
          value?: {
            metadata?: { phone_number_id?: string };
            messages?: Array<{
              id?: string;
              from?: string;
              timestamp?: string;
              type?: string;
              text?: { body?: string };
            }>;
            statuses?: Array<{
              id?: string;
              recipient_id?: string;
              status?: string;
              timestamp?: string;
              errors?: Array<{ code?: number; title?: string }>;
            }>;
            message_template_name?: string;
            event?: string;
          };
        }>;
      }>;
    };

    for (const entry of payload.entry ?? []) {
      for (const change of entry.changes ?? []) {
        const value = change.value;
        if (!value) continue;
        const phoneId = value.metadata?.phone_number_id;

        if (change.field === "message_template_status_update" && value.message_template_name) {
          events.push({
            providerEventId: `tpl:${value.message_template_name}:${value.event ?? "UNKNOWN"}`,
            eventType: "TEMPLATE_UPDATE",
            occurredAtIso: new Date().toISOString(),
            providerAccountExternalId: entry.id,
            templateName: value.message_template_name,
            templateStatus:
              value.event === "APPROVED"
                ? "APPROVED"
                : value.event === "REJECTED"
                  ? "REJECTED"
                  : value.event === "PAUSED"
                    ? "PAUSED"
                    : "PENDING_APPROVAL",
            rawSummary: { event: value.event ?? null },
          });
        }

        for (const msg of value.messages ?? []) {
          if (!msg.id) continue;
          const tsMs = msg.timestamp ? Number(msg.timestamp) * 1000 : Date.now();
          events.push({
            providerEventId: `in:${msg.id}`,
            providerMessageId: msg.id,
            eventType: "INBOUND_MESSAGE",
            occurredAtIso: new Date(Number.isFinite(tsMs) ? tsMs : Date.now()).toISOString(),
            senderAddress: msg.from ? `+${msg.from.replace(/^\+/, "")}` : undefined,
            textBody: msg.text?.body ?? `[${msg.type ?? "message"}]`,
            providerAccountExternalId: entry.id,
            phoneNumberExternalId: phoneId,
            rawSummary: { messageType: msg.type ?? "text" },
          });
        }

        for (const status of value.statuses ?? []) {
          if (!status.id || !status.status) continue;
          const tsMs = status.timestamp ? Number(status.timestamp) * 1000 : Date.now();
          const mappedStatus =
            status.status === "sent"
              ? "PROVIDER_ACCEPTED"
              : status.status === "delivered"
                ? "DELIVERED"
                : status.status === "read"
                  ? "READ"
                  : status.status === "failed"
                    ? "FAILED"
                    : "PENDING";
          const firstErr = status.errors?.[0];
          events.push({
            providerEventId: `st:${status.id}:${status.status}:${status.timestamp ?? "0"}`,
            providerMessageId: status.id,
            eventType: "STATUS_UPDATE",
            occurredAtIso: new Date(Number.isFinite(tsMs) ? tsMs : Date.now()).toISOString(),
            deliveryStatus: mappedStatus,
            failureClass: mappedStatus === "FAILED" ? "TRANSIENT" : "NONE",
            recipientAddress: status.recipient_id,
            providerAccountExternalId: entry.id,
            phoneNumberExternalId: phoneId,
            errorCode: firstErr?.code ? String(firstErr.code) : undefined,
            errorDetail: firstErr?.title,
            rawSummary: { status: status.status },
          });
        }
      }
    }
    return events;
  }
}
