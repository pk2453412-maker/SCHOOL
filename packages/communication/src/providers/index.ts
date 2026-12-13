import type {
  CommChannelType,
  CommProviderType,
  CommunicationProvider,
  ProviderCapabilities,
  ProviderExecutionMode,
} from "../types/index.js";

export function resolveProviderExecutionMode(options: {
  configured: boolean;
  explicitEnabled?: boolean;
  simulateSandbox?: boolean;
}): ProviderExecutionMode {
  if (!options.configured) {
    return "DISABLED";
  }
  const liveGlobal = process.env.COMMUNICATION_LIVE_DELIVERY_ENABLED === "true";
  if (liveGlobal && options.explicitEnabled !== false && options.simulateSandbox !== true) {
    return "LIVE_EXTERNAL";
  }
  if (options.simulateSandbox !== false) {
    return "SANDBOX_SIMULATED";
  }
  return "DISABLED";
}

export function getDefaultProviderCapabilities(provider: CommProviderType): ProviderCapabilities {
  switch (provider) {
    case "META_WHATSAPP":
      return {
        canSendText: true,
        canSendTemplates: true,
        canReceiveReplies: true,
        supportsDeliveryReceipts: true,
        supportsReadReceipts: true,
        supportsAttachments: true,
        supportsInteractiveButtons: true,
        supportsCostReporting: true,
        requiresTemplateOutsideWindow: true,
        requiresDltRegistration: false,
      };
    case "SMTP_EMAIL":
      return {
        canSendText: true,
        canSendTemplates: true,
        canReceiveReplies: false,
        supportsDeliveryReceipts: false,
        supportsReadReceipts: false,
        supportsAttachments: true,
        supportsInteractiveButtons: false,
        supportsCostReporting: false,
        requiresTemplateOutsideWindow: false,
        requiresDltRegistration: false,
      };
    case "SMS_DLT_GATEWAY":
      return {
        canSendText: false,
        canSendTemplates: true,
        canReceiveReplies: false,
        supportsDeliveryReceipts: true,
        supportsReadReceipts: false,
        supportsAttachments: false,
        supportsInteractiveButtons: false,
        supportsCostReporting: true,
        requiresTemplateOutsideWindow: false,
        requiresDltRegistration: true,
      };
    case "WEB_PUSH_VAPID":
      return {
        canSendText: true,
        canSendTemplates: false,
        canReceiveReplies: false,
        supportsDeliveryReceipts: true,
        supportsReadReceipts: false,
        supportsAttachments: false,
        supportsInteractiveButtons: true,
        supportsCostReporting: false,
        requiresTemplateOutsideWindow: false,
        requiresDltRegistration: false,
      };
    case "MOBILE_FCM_APNS":
      return {
        canSendText: false,
        canSendTemplates: false,
        canReceiveReplies: false,
        supportsDeliveryReceipts: false,
        supportsReadReceipts: false,
        supportsAttachments: false,
        supportsInteractiveButtons: false,
        supportsCostReporting: false,
        requiresTemplateOutsideWindow: false,
        requiresDltRegistration: false,
      };
    case "INTERNAL_IN_APP":
      return {
        canSendText: true,
        canSendTemplates: true,
        canReceiveReplies: true,
        supportsDeliveryReceipts: true,
        supportsReadReceipts: true,
        supportsAttachments: false,
        supportsInteractiveButtons: false,
        supportsCostReporting: false,
        requiresTemplateOutsideWindow: false,
        requiresDltRegistration: false,
      };
  }
}

export function mapChannelToDefaultProvider(channel: CommChannelType): CommProviderType {
  switch (channel) {
    case "WHATSAPP":
      return "META_WHATSAPP";
    case "EMAIL":
      return "SMTP_EMAIL";
    case "SMS":
      return "SMS_DLT_GATEWAY";
    case "WEB_PUSH":
      return "WEB_PUSH_VAPID";
    case "MOBILE_PUSH":
      return "MOBILE_FCM_APNS";
    case "IN_APP":
      return "INTERNAL_IN_APP";
  }
}

export class ProviderAdapterRegistry {
  private readonly adapters = new Map<string, CommunicationProvider>();

  register(schoolId: string, adapter: CommunicationProvider): void {
    this.adapters.set(`${schoolId}:${adapter.providerType}`, adapter);
  }

  get(schoolId: string, providerType: CommProviderType): CommunicationProvider | undefined {
    return this.adapters.get(`${schoolId}:${providerType}`);
  }
}
