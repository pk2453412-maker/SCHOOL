import crypto from "node:crypto";
import { assertSafeOutboundHost } from "../../crypto/index.js";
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

export interface SmsDltProviderOptions {
  providerName: string;
  apiEndpoint?: string;
  apiKey?: string;
  dltEntityId?: string;
  dltSenderHeader?: string;
  enabled: boolean;
  simulateSandbox?: boolean;
}

export class SmsDltProvider implements CommunicationProvider {
  readonly providerType = "SMS_DLT_GATEWAY" as const;
  readonly channel = "SMS" as const;

  constructor(private readonly options: SmsDltProviderOptions) {}

  getCapabilities(): ProviderCapabilities {
    return getDefaultProviderCapabilities("SMS_DLT_GATEWAY");
  }

  async validateConfiguration(): Promise<ProviderHealth> {
    const hasDlt = Boolean(this.options.dltEntityId && this.options.dltSenderHeader);
    if (!this.options.enabled || !hasDlt) {
      return {
        ok: false,
        status: "UNCONFIGURED",
        executionMode: "DISABLED",
        checkedAtIso: new Date().toISOString(),
        message:
          "SMS DLT gateway remains disabled until configured with approved DLT Entity ID and Sender Header.",
      };
    }

    const mode = resolveProviderExecutionMode({
      configured: true,
      explicitEnabled: this.options.enabled,
      simulateSandbox: this.options.simulateSandbox,
    });

    if (mode === "LIVE_EXTERNAL" && this.options.apiEndpoint) {
      try {
        assertSafeOutboundHost(this.options.apiEndpoint);
      } catch (error) {
        return {
          ok: false,
          status: "AUTH_FAILED",
          executionMode: "DISABLED",
          checkedAtIso: new Date().toISOString(),
          message: error instanceof Error ? error.message : "Invalid SMS API endpoint.",
        };
      }
    }

    return {
      ok: mode !== "DISABLED",
      status: mode === "DISABLED" ? "PAUSED" : "HEALTHY",
      executionMode: mode,
      checkedAtIso: new Date().toISOString(),
      message:
        mode === "SANDBOX_SIMULATED"
          ? `Sandbox SMS DLT simulator configured (${this.options.dltSenderHeader}).`
          : mode === "LIVE_EXTERNAL"
            ? `SMS DLT gateway active (${this.options.providerName}).`
            : "SMS gateway disabled pending live activation.",
    };
  }

  async sendMessage(input: SendMessageInput): Promise<SendMessageResult> {
    const dltTemplateId = input.metadata?.dltTemplateId;
    if (!this.options.enabled || !this.options.dltEntityId || !this.options.dltSenderHeader) {
      return {
        accepted: false,
        simulated: false,
        providerMessageId: null,
        status: "FAILED",
        failureClass: "CHANNEL_DISABLED",
        errorCode: "SMS_NOT_ENABLED",
        errorMessage: "SMS provider is disabled until DLT entity and sender header are configured.",
      };
    }
    if (!dltTemplateId) {
      return {
        accepted: false,
        simulated: false,
        providerMessageId: null,
        status: "FAILED",
        failureClass: "POLICY_REJECTED",
        errorCode: "DLT_TEMPLATE_REQUIRED",
        errorMessage: "Approved India DLT content template ID is required before SMS dispatch.",
      };
    }

    const mode = resolveProviderExecutionMode({
      configured: true,
      explicitEnabled: this.options.enabled,
      simulateSandbox: this.options.simulateSandbox,
    });
    if (mode === "DISABLED") {
      return {
        accepted: false,
        simulated: false,
        providerMessageId: null,
        status: "FAILED",
        failureClass: "CHANNEL_DISABLED",
        errorCode: "SMS_LIVE_DISABLED",
        errorMessage: "SMS live delivery is disabled.",
      };
    }

    let phone: string;
    try {
      phone = normalizePhoneE164(input.recipientAddress);
    } catch (error) {
      return {
        accepted: false,
        simulated: mode === "SANDBOX_SIMULATED",
        providerMessageId: null,
        status: "FAILED",
        failureClass: "PERMANENT_INVALID_RECIPIENT",
        errorMessage: error instanceof Error ? error.message : "Invalid recipient phone.",
      };
    }

    if (mode === "SANDBOX_SIMULATED") {
      const simId = `sms.sim.${crypto.createHash("sha256").update(input.idempotencyKey).digest("hex").slice(0, 16)}`;
      return {
        accepted: true,
        simulated: true,
        providerMessageId: simId,
        status: "PROVIDER_ACCEPTED",
        failureClass: "NONE",
        estimatedCostMinor: 25,
        currency: "INR",
        rawSummary: {
          mode: "SANDBOX_SIMULATED",
          dltSenderHeader: this.options.dltSenderHeader,
          to: phone,
        },
      };
    }

    if (!this.options.apiEndpoint || !this.options.apiKey) {
      return {
        accepted: false,
        simulated: false,
        providerMessageId: null,
        status: "FAILED",
        failureClass: "CHANNEL_DISABLED",
        errorMessage: "SMS API endpoint or API key missing for live delivery.",
      };
    }

    assertSafeOutboundHost(this.options.apiEndpoint);
    const response = await fetch(this.options.apiEndpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${this.options.apiKey}`,
      },
      body: JSON.stringify({
        sender: this.options.dltSenderHeader,
        entityId: this.options.dltEntityId,
        templateId: dltTemplateId,
        to: phone,
        message: input.bodyText,
      }),
    });

    if (!response.ok) {
      return {
        accepted: false,
        simulated: false,
        providerMessageId: null,
        status: "FAILED",
        failureClass: response.status === 401 || response.status === 403 ? "AUTH_ERROR" : "TRANSIENT",
        errorCode: String(response.status),
        errorMessage: `SMS gateway returned HTTP ${response.status}`,
      };
    }

    return {
      accepted: true,
      simulated: false,
      providerMessageId: `sms.${input.messageId}`,
      status: "PROVIDER_ACCEPTED",
      failureClass: "NONE",
      estimatedCostMinor: 25,
      currency: "INR",
    };
  }

  async verifyWebhook(): Promise<VerifiedWebhook> {
    return {
      verified: false,
      reason: "SMS delivery callback verification requires provider-specific signature setup.",
    };
  }

  normalizeEvent(): NormalizedMessageEvent[] {
    return [];
  }
}
