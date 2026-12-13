import "server-only";
import { randomUUID } from "node:crypto";
import {
  decryptCommunicationSecret,
  encryptCommunicationSecret,
  maskSecretValue,
} from "@arclivo/communication/crypto";
import { MetaWhatsAppProvider } from "@arclivo/communication/channels/whatsapp";
import { SmtpEmailProvider, evaluateEmailDeliverability } from "@arclivo/communication/channels/email";
import { SmsDltProvider } from "@arclivo/communication/channels/sms";
import { WebPushProvider, generateVapidKeyPair } from "@arclivo/communication/channels/web-push";
import { MobilePushFoundationProvider } from "@arclivo/communication/channels/mobile-push";
import { InAppNotificationProvider } from "@arclivo/communication/channels/in-app";
import {
  smsDltConfigSchema,
  smtpConfigSchema,
  webPushSubscribeSchema,
  whatsappConfigSchema,
} from "@arclivo/communication/schemas";
import type { CommChannelType, CommunicationProvider } from "@arclivo/communication/types";
import { getPrismaClient, type Prisma } from "@arclivo/database/client";
import { z } from "zod";
import {
  CommunicationServiceError,
  fromPrismaProviderType,
  invalidateCommunicationCaches,
  recordCommunicationAudit,
  runCommunicationTransaction,
  toPrismaChannel,
  toPrismaProviderType,
} from "./communication-auth";

const channelSettingInputSchema = z.object({
  channel: z.enum(["WHATSAPP", "EMAIL", "SMS", "WEB_PUSH", "MOBILE_PUSH", "IN_APP"]),
  enabled: z.boolean(),
  displayName: z.string().trim().min(2).max(120),
  defaultLanguage: z.string().trim().min(2).max(16).default("en"),
  timezone: z.string().trim().min(3).max(64).default("Asia/Kolkata"),
  dailySendLimit: z.number().int().min(1).max(1_000_000).default(500),
  quietHoursStart: z.number().int().min(0).max(23).nullable().optional(),
  quietHoursEnd: z.number().int().min(0).max(23).nullable().optional(),
  requireApprovalOver: z.number().int().min(1).max(100_000).default(50),
  allowEmergencyBypass: z.boolean().default(true),
  branchId: z.uuid().nullable().optional(),
});

export async function listChannelSettingsAndProviders() {
  return runCommunicationTransaction(
    ["school.communication.view", "communication.view"],
    async (tx, scope) => {
      const [channels, accounts, senders, vapidPublicKey] = await Promise.all([
        tx.communicationChannelConfig.findMany({
          where: { schoolId: scope.schoolId },
          orderBy: { channel: "asc" },
        }),
        tx.communicationProviderAccount.findMany({
          where: { schoolId: scope.schoolId },
          include: {
            credentials: {
              where: { revokedAt: null },
              select: { id: true, credentialKind: true, maskedHint: true, keyVersion: true, rotatedAt: true },
            },
          },
          orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
        }),
        tx.communicationSender.findMany({
          where: { schoolId: scope.schoolId },
          orderBy: { isDefault: "desc" },
        }),
        Promise.resolve(process.env.VAPID_PUBLIC_KEY?.trim() || null),
      ]);

      return {
        timezone: scope.timezone,
        liveDeliveryEnabled: process.env.COMMUNICATION_LIVE_DELIVERY_ENABLED === "true",
        vapidConfigured: Boolean(vapidPublicKey),
        vapidPublicKey,
        channels,
        providers: accounts.map((acc) => ({
          id: acc.id,
          channel: acc.channel,
          provider: acc.provider,
          accountLabel: acc.accountLabel,
          externalAccountRef: acc.externalAccountRef,
          phoneNumberId: acc.phoneNumberId,
          webhookEndpointId: acc.webhookEndpointId,
          configSummary: acc.configJson,
          capabilities: acc.capabilitiesJson,
          healthStatus: acc.healthStatus,
          lastHealthCheckAt: acc.lastHealthCheckAt?.toISOString() ?? null,
          lastHealthError: acc.lastHealthError,
          isDefault: acc.isDefault,
          isActive: acc.isActive,
          maskedCredentials: acc.credentials,
        })),
        senders,
      };
    },
    { requireFeatureKey: "communication", allowSuspendedSchoolReadOnly: true },
  );
}

export async function upsertChannelSettings(rawInput: unknown) {
  const parsed = channelSettingInputSchema.parse(rawInput);
  const result = await runCommunicationTransaction(
    ["school.communication.providers.manage", "communication.manage"],
    async (tx, scope) => {
      const existing = await tx.communicationChannelConfig.findFirst({
        where: {
          schoolId: scope.schoolId,
          branchId: parsed.branchId ?? null,
          channel: parsed.channel,
        },
      });

      const saved = existing
        ? await tx.communicationChannelConfig.update({
            where: { id: existing.id },
            data: {
              enabled: parsed.enabled,
              displayName: parsed.displayName,
              defaultLanguage: parsed.defaultLanguage,
              timezone: parsed.timezone,
              dailySendLimit: parsed.dailySendLimit,
              quietHoursStart: parsed.quietHoursStart ?? null,
              quietHoursEnd: parsed.quietHoursEnd ?? null,
              requireApprovalOver: parsed.requireApprovalOver,
              allowEmergencyBypass: parsed.allowEmergencyBypass,
            },
          })
        : await tx.communicationChannelConfig.create({
            data: {
              id: randomUUID(),
              schoolId: scope.schoolId,
              branchId: parsed.branchId ?? null,
              channel: parsed.channel,
              enabled: parsed.enabled,
              displayName: parsed.displayName,
              defaultLanguage: parsed.defaultLanguage,
              timezone: parsed.timezone,
              dailySendLimit: parsed.dailySendLimit,
              quietHoursStart: parsed.quietHoursStart ?? null,
              quietHoursEnd: parsed.quietHoursEnd ?? null,
              requireApprovalOver: parsed.requireApprovalOver,
              allowEmergencyBypass: parsed.allowEmergencyBypass,
            },
          });

      await recordCommunicationAudit(tx, scope, {
        action: "communication.channel.updated",
        entityType: "CommunicationChannelConfig",
        entityId: saved.id,
        metadata: { channel: saved.channel, enabled: saved.enabled },
      });
      return saved;
    },
    { requestedBranchId: parsed.branchId ?? undefined, requireFeatureKey: "communication" },
  );
  await invalidateCommunicationCaches(result.schoolId);
  return result;
}

export async function connectWhatsAppAccount(rawInput: unknown) {
  const input = whatsappConfigSchema.parse(rawInput);
  const res = await runCommunicationTransaction(
    ["school.communication.providers.manage", "communication.manage"],
    async (tx, scope) => {
      // Cross-tenant conflict lookup runs outside school RLS using boolean existence only.
      const globalConflict = await getPrismaClient().communicationProviderAccount.findFirst({
        where: {
          provider: "META_WHATSAPP_CLOUD",
          phoneNumberId: input.phoneNumberId,
          NOT: { schoolId: scope.schoolId },
        },
        select: { id: true },
      });
      if (globalConflict) {
        throw new CommunicationServiceError(
          "This WhatsApp phone_number_id is already bound to another school workspace.",
          409,
          "WHATSAPP_PHONE_CONFLICT",
        );
      }

      const adapter = new MetaWhatsAppProvider(input);
      const health = await adapter.validateConfiguration();
      const accountId = randomUUID();
      const webhookEndpointId = `wa_${randomUUID().replace(/-/g, "").slice(0, 20)}`;

      const existing = await tx.communicationProviderAccount.findFirst({
        where: { schoolId: scope.schoolId, provider: "META_WHATSAPP_CLOUD", phoneNumberId: input.phoneNumberId },
      });

      const savedAccount = existing
        ? await tx.communicationProviderAccount.update({
            where: { id: existing.id },
            data: {
              accountLabel: `${input.businessName} (${input.displayPhoneNumber})`,
              externalAccountRef: input.wabaId,
              configJson: {
                wabaId: input.wabaId,
                phoneNumberId: input.phoneNumberId,
                displayPhoneNumber: input.displayPhoneNumber,
                businessName: input.businessName,
                graphApiVersion: input.graphApiVersion,
                simulateSandbox: input.simulateSandbox,
              },
              capabilitiesJson: adapter.getCapabilities() as unknown as Prisma.InputJsonValue,
              healthStatus: health.ok ? "HEALTHY" : health.status === "AUTH_FAILED" ? "AUTH_FAILED" : "DEGRADED",
              lastHealthCheckAt: new Date(),
              lastHealthError: health.ok ? null : health.message,
              isDefault: true,
              isActive: true,
            },
          })
        : await tx.communicationProviderAccount.create({
            data: {
              id: accountId,
              schoolId: scope.schoolId,
              branchId: scope.activeBranchId ?? null,
              channel: "WHATSAPP",
              provider: "META_WHATSAPP_CLOUD",
              accountLabel: `${input.businessName} (${input.displayPhoneNumber})`,
              externalAccountRef: input.wabaId,
              phoneNumberId: input.phoneNumberId,
              webhookEndpointId,
              configJson: {
                wabaId: input.wabaId,
                phoneNumberId: input.phoneNumberId,
                displayPhoneNumber: input.displayPhoneNumber,
                businessName: input.businessName,
                graphApiVersion: input.graphApiVersion,
                simulateSandbox: input.simulateSandbox,
              },
              capabilitiesJson: adapter.getCapabilities() as unknown as Prisma.InputJsonValue,
              healthStatus: health.ok ? "HEALTHY" : health.status === "AUTH_FAILED" ? "AUTH_FAILED" : "DEGRADED",
              lastHealthCheckAt: new Date(),
              lastHealthError: health.ok ? null : health.message,
              isDefault: true,
              isActive: true,
            },
          });

      const secretPairs: Array<[string, string | undefined]> = [
        ["META_ACCESS_TOKEN", input.accessToken],
        ["META_APP_SECRET", input.appSecret],
        ["META_WEBHOOK_VERIFY_TOKEN", input.webhookVerifyToken],
      ];
      for (const [kind, plain] of secretPairs) {
        if (!plain) continue;
        await tx.communicationCredential.updateMany({
          where: { schoolId: scope.schoolId, providerAccountId: savedAccount.id, credentialKind: kind, revokedAt: null },
          data: { revokedAt: new Date() },
        });
        await tx.communicationCredential.create({
          data: {
            id: randomUUID(),
            schoolId: scope.schoolId,
            providerAccountId: savedAccount.id,
            credentialKind: kind,
            encryptedEnvelope: encryptCommunicationSecret(plain),
            maskedHint: maskSecretValue(plain),
            createdByUserId: scope.actorId,
          },
        });
      }

      await recordCommunicationAudit(tx, scope, {
        action: "communication.whatsapp.connected",
        entityType: "CommunicationProviderAccount",
        entityId: savedAccount.id,
        metadata: { wabaId: input.wabaId, phoneNumberId: input.phoneNumberId, health: savedAccount.healthStatus },
      });

      return {
        schoolId: scope.schoolId,
        providerAccountId: savedAccount.id,
        webhookEndpointId: savedAccount.webhookEndpointId,
        health,
      };
    },
    { requireFeatureKey: "communication" },
  );
  await invalidateCommunicationCaches(res.schoolId);
  return res;
}

export async function connectSmtpAccount(rawInput: unknown) {
  const input = smtpConfigSchema.parse(rawInput);
  return runCommunicationTransaction(
    ["school.communication.providers.manage", "communication.manage"],
    async (tx, scope) => {
      const adapter = new SmtpEmailProvider(input);
      const health = await adapter.validateConfiguration();
      const checklist = evaluateEmailDeliverability(input);

      const savedAccount = await tx.communicationProviderAccount.create({
        data: {
          id: randomUUID(),
          schoolId: scope.schoolId,
          branchId: scope.activeBranchId ?? null,
          channel: "EMAIL",
          provider: "SMTP",
          accountLabel: `${input.fromName} <${input.fromEmail}>`,
          externalAccountRef: `${input.host}:${input.port}`,
          webhookEndpointId: `em_${randomUUID().replace(/-/g, "").slice(0, 20)}`,
          configJson: {
            host: input.host,
            port: input.port,
            secure: input.secure,
            requireTls: input.requireTls,
            username: input.username ?? null,
            fromEmail: input.fromEmail,
            fromName: input.fromName,
            replyToEmail: input.replyToEmail ?? null,
            spfConfigured: input.spfConfigured,
            dkimConfigured: input.dkimConfigured,
            dmarcConfigured: input.dmarcConfigured,
            simulateLocalCapture: input.simulateLocalCapture,
          },
          capabilitiesJson: adapter.getCapabilities() as unknown as Prisma.InputJsonValue,
          healthStatus: health.ok ? "HEALTHY" : "DEGRADED",
          lastHealthCheckAt: new Date(),
          lastHealthError: health.ok ? null : health.message,
          isDefault: true,
          isActive: true,
        },
      });

      if (input.password) {
        await tx.communicationCredential.create({
          data: {
            id: randomUUID(),
            schoolId: scope.schoolId,
            providerAccountId: savedAccount.id,
            credentialKind: "SMTP_PASSWORD",
            encryptedEnvelope: encryptCommunicationSecret(input.password),
            maskedHint: maskSecretValue(input.password),
            createdByUserId: scope.actorId,
          },
        });
      }

      await recordCommunicationAudit(tx, scope, {
        action: "communication.smtp.connected",
        entityType: "CommunicationProviderAccount",
        entityId: savedAccount.id,
        metadata: { host: input.host, fromEmail: input.fromEmail, health: savedAccount.healthStatus },
      });

      return { providerAccountId: savedAccount.id, health, deliverabilityChecklist: checklist };
    },
    { requireFeatureKey: "communication" },
  );
}

export async function configureSmsDltAccount(rawInput: unknown) {
  const input = smsDltConfigSchema.parse(rawInput);
  return runCommunicationTransaction(
    ["school.communication.providers.manage", "communication.manage"],
    async (tx, scope) => {
      const adapter = new SmsDltProvider(input);
      const health = await adapter.validateConfiguration();

      const savedAccount = await tx.communicationProviderAccount.create({
        data: {
          id: randomUUID(),
          schoolId: scope.schoolId,
          branchId: scope.activeBranchId ?? null,
          channel: "SMS",
          provider: "SMS_DLT_GATEWAY",
          accountLabel: `${input.providerName} (${input.dltSenderHeader ?? "UNCONFIGURED"})`,
          externalAccountRef: input.dltEntityId ?? null,
          webhookEndpointId: `sms_${randomUUID().replace(/-/g, "").slice(0, 20)}`,
          configJson: {
            providerName: input.providerName,
            apiEndpoint: input.apiEndpoint ?? null,
            dltEntityId: input.dltEntityId ?? null,
            dltSenderHeader: input.dltSenderHeader ?? null,
            enabled: input.enabled,
            simulateSandbox: input.simulateSandbox,
          },
          capabilitiesJson: adapter.getCapabilities() as unknown as Prisma.InputJsonValue,
          healthStatus: health.ok ? "HEALTHY" : "UNVERIFIED",
          lastHealthCheckAt: new Date(),
          lastHealthError: health.ok ? null : health.message,
          isDefault: false,
          isActive: input.enabled,
        },
      });

      if (input.apiKey) {
        await tx.communicationCredential.create({
          data: {
            id: randomUUID(),
            schoolId: scope.schoolId,
            providerAccountId: savedAccount.id,
            credentialKind: "SMS_API_KEY",
            encryptedEnvelope: encryptCommunicationSecret(input.apiKey),
            maskedHint: maskSecretValue(input.apiKey),
            createdByUserId: scope.actorId,
          },
        });
      }

      await recordCommunicationAudit(tx, scope, {
        action: "communication.sms.configured",
        entityType: "CommunicationProviderAccount",
        entityId: savedAccount.id,
        metadata: { enabled: input.enabled, dltHeader: input.dltSenderHeader ?? null },
      });

      return { providerAccountId: savedAccount.id, health };
    },
    { requireFeatureKey: "communication" },
  );
}

export async function runProviderHealthCheck(providerAccountId: string) {
  const validId = z.uuid().parse(providerAccountId);
  return runCommunicationTransaction(
    ["school.communication.providers.test", "communication.manage"],
    async (tx, scope) => {
      const account = await tx.communicationProviderAccount.findFirst({
        where: { id: validId, schoolId: scope.schoolId },
        include: { credentials: { where: { revokedAt: null } } },
      });
      if (!account) {
        throw new CommunicationServiceError("Provider account not found.", 404, "PROVIDER_NOT_FOUND");
      }
      const adapter = buildRuntimeProviderFromRecord(account);
      const health = await adapter.validateConfiguration();
      await tx.communicationProviderAccount.update({
        where: { id: account.id },
        data: {
          healthStatus: health.ok ? "HEALTHY" : health.status === "AUTH_FAILED" ? "AUTH_FAILED" : "DEGRADED",
          lastHealthCheckAt: new Date(),
          lastHealthError: health.ok ? null : health.message,
        },
      });
      return { providerAccountId: account.id, health };
    },
    { requireFeatureKey: "communication" },
  );
}

export async function sendTestProviderMessage(rawInput: unknown) {
  const input = z
    .object({
      providerAccountId: z.uuid(),
      recipientAddress: z.string().trim().min(4).max(200),
      confirmExplicitTestSend: z.literal(true),
      subject: z.string().trim().max(200).optional(),
      bodyText: z.string().trim().min(2).max(1000).default("Arclivo communication provider test check."),
      templateCode: z.string().trim().max(80).optional(),
    })
    .parse(rawInput);

  return runCommunicationTransaction(
    ["school.communication.providers.test", "communication.manage"],
    async (tx, scope) => {
      const account = await tx.communicationProviderAccount.findFirst({
        where: { id: input.providerAccountId, schoolId: scope.schoolId },
        include: { credentials: { where: { revokedAt: null } } },
      });
      if (!account) {
        throw new CommunicationServiceError("Provider account not found.", 404, "PROVIDER_NOT_FOUND");
      }
      const adapter = buildRuntimeProviderFromRecord(account);
      const result = await adapter.sendMessage({
        schoolId: scope.schoolId,
        messageId: randomUUID(),
        idempotencyKey: `test:${account.id}:${Date.now()}`,
        channel: account.channel as CommChannelType,
        purpose: "GENERAL_SUPPORT",
        recipientAddress: input.recipientAddress,
        subject: input.subject ?? "Provider Test Verification",
        bodyText: input.bodyText,
        templateCode: input.templateCode,
      });

      await recordCommunicationAudit(tx, scope, {
        action: "communication.provider.test_sent",
        entityType: "CommunicationProviderAccount",
        entityId: account.id,
        metadata: { accepted: result.accepted, simulated: result.simulated, status: result.status },
      });
      return result;
    },
    { requireFeatureKey: "communication" },
  );
}

export async function subscribeWebPush(rawInput: unknown, userAgent?: string | null) {
  const input = webPushSubscribeSchema.parse(rawInput);
  return runCommunicationTransaction(
    ["school.communication.preferences.manage", "school.communication.view", "communication.view"],
    async (tx, scope) => {
      const existing = await tx.pushSubscription.findFirst({
        where: { schoolId: scope.schoolId, userId: scope.actorId, endpoint: input.endpoint },
      });
      if (existing) {
        return tx.pushSubscription.update({
          where: { id: existing.id },
          data: {
            p256dhKey: input.keys.p256dh,
            authSecret: input.keys.auth,
            userAgent: userAgent?.slice(0, 240) ?? null,
            isActive: true,
            revokedAt: null,
          },
          select: { id: true, endpoint: true, isActive: true },
        });
      }
      return tx.pushSubscription.create({
        data: {
          id: randomUUID(),
          schoolId: scope.schoolId,
          userId: scope.actorId,
          endpoint: input.endpoint,
          p256dhKey: input.keys.p256dh,
          authSecret: input.keys.auth,
          userAgent: userAgent?.slice(0, 240) ?? null,
          isActive: true,
        },
        select: { id: true, endpoint: true, isActive: true },
      });
    },
    {
      allowSelfStudentAccess: true,
      allowLinkedGuardianAccess: true,
      allowTeacherAssignedScope: true,
    },
  );
}

export async function unsubscribeWebPush(rawEndpoint: string) {
  const endpoint = z.url().parse(rawEndpoint);
  return runCommunicationTransaction(
    ["school.communication.preferences.manage", "school.communication.view", "communication.view"],
    async (tx, scope) => {
      const updated = await tx.pushSubscription.updateMany({
        where: { schoolId: scope.schoolId, userId: scope.actorId, endpoint },
        data: { isActive: false, revokedAt: new Date() },
      });
      return { revokedCount: updated.count };
    },
    {
      allowSelfStudentAccess: true,
      allowLinkedGuardianAccess: true,
      allowTeacherAssignedScope: true,
    },
  );
}

export function buildRuntimeProviderFromRecord(account: {
  id: string;
  channel: string;
  provider: string;
  externalAccountRef: string | null;
  phoneNumberId: string | null;
  configJson: unknown;
  credentials: Array<{ credentialKind: string; encryptedEnvelope: string }>;
}): CommunicationProvider {
  const cfg = (account.configJson ?? {}) as Record<string, unknown>;
  const secretMap = new Map<string, string>();
  for (const cred of account.credentials) {
    try {
      secretMap.set(cred.credentialKind, decryptCommunicationSecret(cred.encryptedEnvelope));
    } catch {
      // Malformed/unreadable credential degrades cleanly at provider health/send step
    }
  }

  const domainProvider = fromPrismaProviderType(account.provider);
  switch (domainProvider) {
    case "META_WHATSAPP":
      return new MetaWhatsAppProvider({
        wabaId: String(cfg.wabaId ?? account.externalAccountRef ?? ""),
        phoneNumberId: String(cfg.phoneNumberId ?? account.phoneNumberId ?? ""),
        displayPhoneNumber: String(cfg.displayPhoneNumber ?? ""),
        businessName: String(cfg.businessName ?? "School WhatsApp"),
        graphApiVersion: String(cfg.graphApiVersion ?? "v21.0"),
        accessToken: secretMap.get("META_ACCESS_TOKEN"),
        appSecret: secretMap.get("META_APP_SECRET"),
        webhookVerifyToken: secretMap.get("META_WEBHOOK_VERIFY_TOKEN"),
        simulateSandbox: cfg.simulateSandbox !== false,
      });
    case "SMTP_EMAIL":
      return new SmtpEmailProvider({
        host: String(cfg.host ?? ""),
        port: Number(cfg.port ?? 587),
        secure: cfg.secure === true,
        requireTls: cfg.requireTls !== false,
        username: cfg.username ? String(cfg.username) : undefined,
        password: secretMap.get("SMTP_PASSWORD"),
        fromEmail: String(cfg.fromEmail ?? "noreply@arclivo.local"),
        fromName: String(cfg.fromName ?? "School"),
        replyToEmail: cfg.replyToEmail ? String(cfg.replyToEmail) : undefined,
        spfConfigured: cfg.spfConfigured === true,
        dkimConfigured: cfg.dkimConfigured === true,
        dmarcConfigured: cfg.dmarcConfigured === true,
        simulateLocalCapture: cfg.simulateLocalCapture !== false,
      });
    case "SMS_DLT_GATEWAY":
      return new SmsDltProvider({
        providerName: String(cfg.providerName ?? "INDIA_DLT_GATEWAY"),
        apiEndpoint: cfg.apiEndpoint ? String(cfg.apiEndpoint) : undefined,
        apiKey: secretMap.get("SMS_API_KEY"),
        dltEntityId: cfg.dltEntityId ? String(cfg.dltEntityId) : undefined,
        dltSenderHeader: cfg.dltSenderHeader ? String(cfg.dltSenderHeader) : undefined,
        enabled: cfg.enabled === true,
        simulateSandbox: cfg.simulateSandbox === true,
      });
    case "WEB_PUSH_VAPID": {
      const fallbackKeys =
        !process.env.VAPID_PUBLIC_KEY || !process.env.VAPID_PRIVATE_KEY
          ? generateVapidKeyPair()
          : null;
      return new WebPushProvider({
        vapidSubject: process.env.VAPID_SUBJECT ?? "mailto:support@arclivo.local",
        vapidPublicKey: process.env.VAPID_PUBLIC_KEY ?? fallbackKeys?.publicKeyBase64Url,
        vapidPrivateKeyPem: process.env.VAPID_PRIVATE_KEY ?? fallbackKeys?.privateKeyPem,
        simulateSandbox: cfg.simulateSandbox !== false,
      });
    }
    case "MOBILE_FCM_APNS":
      return new MobilePushFoundationProvider();
    case "INTERNAL_IN_APP":
      return new InAppNotificationProvider();
  }
}

export async function loadRuntimeProviderAdapterInTx(
  tx: Prisma.TransactionClient,
  schoolId: string,
  channel: CommChannelType,
): Promise<{ providerAccountId: string | null; adapter: CommunicationProvider }> {
  if (channel === "IN_APP") {
    return { providerAccountId: null, adapter: new InAppNotificationProvider() };
  }
  const account = await tx.communicationProviderAccount.findFirst({
    where: {
      schoolId,
      channel: toPrismaChannel(channel),
      isActive: true,
    },
    include: { credentials: { where: { revokedAt: null } } },
    orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
  });

  if (!account) {
    if (channel === "WEB_PUSH") {
      return {
        providerAccountId: null,
        adapter: new WebPushProvider({
          vapidSubject: process.env.VAPID_SUBJECT ?? "mailto:support@arclivo.local",
          vapidPublicKey: process.env.VAPID_PUBLIC_KEY,
          vapidPrivateKeyPem: process.env.VAPID_PRIVATE_KEY,
          simulateSandbox: true,
        }),
      };
    }
    const defaultProvider =
      channel === "WHATSAPP"
        ? new MetaWhatsAppProvider({
            wabaId: "",
            phoneNumberId: "",
            displayPhoneNumber: "",
            businessName: "Unconfigured",
            simulateSandbox: false,
          })
        : channel === "EMAIL"
          ? new SmtpEmailProvider({
              host: "",
              port: 587,
              fromEmail: "",
              fromName: "",
              simulateLocalCapture: false,
            })
          : channel === "SMS"
            ? new SmsDltProvider({ providerName: "UNCONFIGURED", enabled: false })
            : new MobilePushFoundationProvider();
    return { providerAccountId: null, adapter: defaultProvider };
  }

  return {
    providerAccountId: account.id,
    adapter: buildRuntimeProviderFromRecord(account),
  };
}
