import { getDefaultProviderCapabilities } from "../../providers/index.js";
import type {
  CommunicationProvider,
  NormalizedMessageEvent,
  ProviderCapabilities,
  ProviderHealth,
  SendMessageResult,
  VerifiedWebhook,
} from "../../types/index.js";

export class MobilePushFoundationProvider implements CommunicationProvider {
  readonly providerType = "MOBILE_FCM_APNS" as const;
  readonly channel = "MOBILE_PUSH" as const;

  getCapabilities(): ProviderCapabilities {
    return getDefaultProviderCapabilities("MOBILE_FCM_APNS");
  }

  async validateConfiguration(): Promise<ProviderHealth> {
    return {
      ok: false,
      status: "UNCONFIGURED",
      executionMode: "DISABLED",
      checkedAtIso: new Date().toISOString(),
      message: "Native mobile push (FCM/APNs) remains disabled until Phase 29 mobile apps and provider keys are configured.",
    };
  }

  async sendMessage(): Promise<SendMessageResult> {
    return {
      accepted: false,
      simulated: false,
      providerMessageId: null,
      status: "FAILED",
      failureClass: "CHANNEL_DISABLED",
      errorCode: "MOBILE_PUSH_NOT_CONFIGURED",
      errorMessage: "Mobile push delivery is disabled until Phase 29 mobile app integration.",
    };
  }

  async verifyWebhook(): Promise<VerifiedWebhook> {
    return { verified: false, reason: "Mobile push foundation does not process webhooks." };
  }

  normalizeEvent(): NormalizedMessageEvent[] {
    return [];
  }
}
