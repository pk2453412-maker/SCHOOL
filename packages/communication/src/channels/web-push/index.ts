import crypto from "node:crypto";
import { assertSafeOutboundHost } from "../../crypto/index.js";
import { getDefaultProviderCapabilities, resolveProviderExecutionMode } from "../../providers/index.js";
import type {
  CommunicationProvider,
  NormalizedMessageEvent,
  ProviderCapabilities,
  ProviderHealth,
  SendMessageInput,
  SendMessageResult,
  VerifiedWebhook,
} from "../../types/index.js";

function toBase64Url(buf: Buffer): string {
  return buf.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function fromBase64Url(input: string): Buffer {
  const padded = input.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((input.length + 3) % 4);
  return Buffer.from(padded, "base64");
}

export function generateVapidKeyPair(): { publicKeyBase64Url: string; privateKeyPem: string } {
  const { publicKey, privateKey } = crypto.generateKeyPairSync("ec", {
    namedCurve: "prime256v1",
  });
  const jwk = publicKey.export({ format: "jwk" }) as { x: string; y: string };
  const rawPublic = Buffer.concat([
    Buffer.from([0x04]),
    fromBase64Url(jwk.x),
    fromBase64Url(jwk.y),
  ]);
  return {
    publicKeyBase64Url: toBase64Url(rawPublic),
    privateKeyPem: privateKey.export({ format: "pem", type: "pkcs8" }).toString(),
  };
}

export function createVapidJwt(input: {
  audienceOrigin: string;
  subject: string;
  privateKeyPem: string;
  expiresInSeconds?: number;
}): string {
  const header = toBase64Url(Buffer.from(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const exp = Math.floor(Date.now() / 1000) + (input.expiresInSeconds ?? 12 * 3600);
  const payload = toBase64Url(
    Buffer.from(JSON.stringify({ aud: input.audienceOrigin, exp, sub: input.subject })),
  );
  const signingInput = `${header}.${payload}`;
  const signature = crypto.sign("sha256", Buffer.from(signingInput, "utf8"), {
    key: input.privateKeyPem,
    dsaEncoding: "ieee-p1363",
  });
  return `${signingInput}.${toBase64Url(signature)}`;
}

/**
 * Encrypts a Web Push payload according to RFC 8291 (aes128gcm content encoding).
 */
export function encryptWebPushPayload(input: {
  plaintext: string;
  subscriberP256dhBase64Url: string;
  subscriberAuthBase64Url: string;
}): { ciphertextBody: Buffer; localPublicKey: Buffer; salt: Buffer } {
  const uaPublic = fromBase64Url(input.subscriberP256dhBase64Url);
  const authSecret = fromBase64Url(input.subscriberAuthBase64Url);
  if (uaPublic.length !== 65 || uaPublic[0] !== 0x04) {
    throw new Error("Invalid subscriber P-256 uncompressed public key");
  }
  if (authSecret.length !== 16) {
    throw new Error("Invalid subscriber auth secret (expected 16 bytes)");
  }

  const localEcdh = crypto.createECDH("prime256v1");
  localEcdh.generateKeys();
  const asPublic = localEcdh.getPublicKey();
  const ecdhSecret = localEcdh.computeSecret(uaPublic);
  const salt = crypto.randomBytes(16);

  const keyInfo = Buffer.concat([Buffer.from("WebPush: info\u0000", "utf8"), uaPublic, asPublic]);
  const ikm = Buffer.from(crypto.hkdfSync("sha256", ecdhSecret, authSecret, keyInfo, 32));
  const cek = Buffer.from(
    crypto.hkdfSync("sha256", ikm, salt, Buffer.from("Content-Encoding: aes128gcm\u0000", "utf8"), 16),
  );
  const nonce = Buffer.from(
    crypto.hkdfSync("sha256", ikm, salt, Buffer.from("Content-Encoding: nonce\u0000", "utf8"), 12),
  );

  const paddedPlaintext = Buffer.concat([Buffer.from(input.plaintext, "utf8"), Buffer.from([0x02])]);
  const cipher = crypto.createCipheriv("aes-128-gcm", cek, nonce);
  const encrypted = Buffer.concat([cipher.update(paddedPlaintext), cipher.final(), cipher.getAuthTag()]);

  const rs = Buffer.alloc(4);
  rs.writeUInt32BE(4096, 0);
  const header = Buffer.concat([salt, rs, Buffer.from([asPublic.length]), asPublic]);
  return {
    ciphertextBody: Buffer.concat([header, encrypted]),
    localPublicKey: asPublic,
    salt,
  };
}

export interface WebPushProviderOptions {
  vapidSubject: string;
  vapidPublicKey?: string;
  vapidPrivateKeyPem?: string;
  simulateSandbox?: boolean;
}

export class WebPushProvider implements CommunicationProvider {
  readonly providerType = "WEB_PUSH_VAPID" as const;
  readonly channel = "WEB_PUSH" as const;

  constructor(private readonly options: WebPushProviderOptions) {}

  getCapabilities(): ProviderCapabilities {
    return getDefaultProviderCapabilities("WEB_PUSH_VAPID");
  }

  async validateConfiguration(): Promise<ProviderHealth> {
    const configured = Boolean(this.options.vapidPublicKey && this.options.vapidPrivateKeyPem);
    const mode = resolveProviderExecutionMode({
      configured,
      simulateSandbox: this.options.simulateSandbox,
    });
    return {
      ok: mode !== "DISABLED",
      status: mode === "DISABLED" ? "UNCONFIGURED" : "HEALTHY",
      executionMode: mode,
      checkedAtIso: new Date().toISOString(),
      message:
        mode === "DISABLED"
          ? "VAPID public/private keys not configured."
          : `Web Push VAPID adapter ready (${mode}).`,
    };
  }

  async sendMessage(input: SendMessageInput): Promise<SendMessageResult> {
    const mode = resolveProviderExecutionMode({
      configured: Boolean(this.options.vapidPublicKey && this.options.vapidPrivateKeyPem),
      simulateSandbox: this.options.simulateSandbox,
    });
    if (mode === "DISABLED") {
      return {
        accepted: false,
        simulated: false,
        providerMessageId: null,
        status: "FAILED",
        failureClass: "CHANNEL_DISABLED",
        errorMessage: "VAPID Web Push keys are not configured.",
      };
    }

    let subscriptionUrl: URL;
    try {
      subscriptionUrl = new URL(input.recipientAddress);
      assertSafeOutboundHost(input.recipientAddress);
    } catch (error) {
      return {
        accepted: false,
        simulated: mode === "SANDBOX_SIMULATED",
        providerMessageId: null,
        status: "FAILED",
        failureClass: "PERMANENT_INVALID_RECIPIENT",
        errorMessage: error instanceof Error ? error.message : "Invalid push endpoint URL.",
      };
    }

    const p256dh = input.metadata?.p256dh;
    const auth = input.metadata?.auth;
    if (!p256dh || !auth) {
      return {
        accepted: false,
        simulated: mode === "SANDBOX_SIMULATED",
        providerMessageId: null,
        status: "FAILED",
        failureClass: "PERMANENT_INVALID_RECIPIENT",
        errorMessage: "Push subscription cryptographic keys (p256dh/auth) missing.",
      };
    }

    const payloadJson = JSON.stringify({
      title: input.subject ?? "School Notification",
      body: input.bodyText,
      url: input.metadata?.targetUrl ?? "/portal/notifications",
      messageId: input.messageId,
    });

    const encrypted = encryptWebPushPayload({
      plaintext: payloadJson,
      subscriberP256dhBase64Url: p256dh,
      subscriberAuthBase64Url: auth,
    });

    if (mode === "SANDBOX_SIMULATED") {
      return {
        accepted: true,
        simulated: true,
        providerMessageId: `webpush.sim.${input.messageId}`,
        status: "PROVIDER_ACCEPTED",
        failureClass: "NONE",
        estimatedCostMinor: 0,
        currency: "INR",
        rawSummary: {
          mode: "SANDBOX_SIMULATED",
          encryptedBytes: encrypted.ciphertextBody.length,
        },
      };
    }

    const jwt = createVapidJwt({
      audienceOrigin: subscriptionUrl.origin,
      subject: this.options.vapidSubject,
      privateKeyPem: this.options.vapidPrivateKeyPem!,
    });

    const response = await fetch(input.recipientAddress, {
      method: "POST",
      headers: {
        TTL: "3600",
        "Content-Type": "application/octet-stream",
        "Content-Encoding": "aes128gcm",
        Authorization: `vapid t=${jwt}, k=${this.options.vapidPublicKey}`,
      },
      body: new Uint8Array(encrypted.ciphertextBody),
    });

    if (response.status === 404 || response.status === 410) {
      return {
        accepted: false,
        simulated: false,
        providerMessageId: null,
        status: "EXPIRED",
        failureClass: "PERMANENT_INVALID_RECIPIENT",
        errorCode: String(response.status),
        errorMessage: "Web Push subscription expired (HTTP 404/410); revoke subscription.",
      };
    }

    if (!response.ok) {
      return {
        accepted: false,
        simulated: false,
        providerMessageId: null,
        status: "FAILED",
        failureClass: response.status === 429 ? "RATE_LIMIT" : "TRANSIENT",
        errorCode: String(response.status),
        errorMessage: `Web Push endpoint rejected payload with HTTP ${response.status}.`,
      };
    }

    return {
      accepted: true,
      simulated: false,
      providerMessageId: `webpush.${input.messageId}`,
      status: "PROVIDER_ACCEPTED",
      failureClass: "NONE",
      estimatedCostMinor: 0,
      currency: "INR",
    };
  }

  async verifyWebhook(): Promise<VerifiedWebhook> {
    return { verified: false, reason: "Web Push uses subscription endpoints without webhooks." };
  }

  normalizeEvent(): NormalizedMessageEvent[] {
    return [];
  }
}
