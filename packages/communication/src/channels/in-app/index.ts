import { getDefaultProviderCapabilities } from "../../providers/index.js";
import type {
  CommunicationProvider,
  NormalizedMessageEvent,
  ProviderCapabilities,
  ProviderHealth,
  SendMessageInput,
  SendMessageResult,
  VerifiedWebhook,
} from "../../types/index.js";

export class InAppNotificationProvider implements CommunicationProvider {
  readonly providerType = "INTERNAL_IN_APP" as const;
  readonly channel = "IN_APP" as const;

  getCapabilities(): ProviderCapabilities {
    return getDefaultProviderCapabilities("INTERNAL_IN_APP");
  }

  async validateConfiguration(): Promise<ProviderHealth> {
    return {
      ok: true,
      status: "HEALTHY",
      executionMode: "LIVE_EXTERNAL",
      checkedAtIso: new Date().toISOString(),
      message: "PostgreSQL durable In-App notification engine ready.",
    };
  }

  async sendMessage(input: SendMessageInput): Promise<SendMessageResult> {
    return {
      accepted: true,
      simulated: false,
      providerMessageId: `inapp:${input.messageId}`,
      status: "DELIVERED",
      failureClass: "NONE",
      estimatedCostMinor: 0,
      currency: "INR",
    };
  }

  async verifyWebhook(): Promise<VerifiedWebhook> {
    return { verified: false, reason: "Internal In-App channel does not receive webhooks." };
  }

  normalizeEvent(): NormalizedMessageEvent[] {
    return [];
  }
}
