import crypto from "node:crypto";
import net from "node:net";
import tls from "node:tls";
import { assertSafeOutboundHost, verifyWebhookHmacSha256 } from "../../crypto/index.js";
import { getDefaultProviderCapabilities, resolveProviderExecutionMode } from "../../providers/index.js";
import { assertNoHeaderInjection, normalizeEmailAddress } from "../../schemas/index.js";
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

export interface EmailDeliverabilityChecklist {
  spfConfigured: boolean;
  dkimConfigured: boolean;
  dmarcConfigured: boolean;
  replyToConfigured: boolean;
  tlsEnforced: boolean;
  overallReady: boolean;
  warnings: string[];
}

export function evaluateEmailDeliverability(config: {
  spfConfigured?: boolean;
  dkimConfigured?: boolean;
  dmarcConfigured?: boolean;
  replyToEmail?: string;
  requireTls?: boolean;
}): EmailDeliverabilityChecklist {
  const warnings: string[] = [];
  if (!config.spfConfigured) warnings.push("SPF TXT record checklist item not marked verified.");
  if (!config.dkimConfigured) warnings.push("DKIM signing key checklist item not marked verified.");
  if (!config.dmarcConfigured) warnings.push("DMARC policy record checklist item not marked verified.");
  if (!config.replyToEmail) warnings.push("Reply-To address is unset; replies route to From address.");
  if (config.requireTls === false) warnings.push("TLS enforcement disabled; enable STARTTLS/SMTPS.");
  return {
    spfConfigured: Boolean(config.spfConfigured),
    dkimConfigured: Boolean(config.dkimConfigured),
    dmarcConfigured: Boolean(config.dmarcConfigured),
    replyToConfigured: Boolean(config.replyToEmail),
    tlsEnforced: config.requireTls !== false,
    overallReady:
      Boolean(config.spfConfigured && config.dkimConfigured && config.dmarcConfigured) &&
      config.requireTls !== false,
    warnings,
  };
}

export interface SmtpProviderOptions {
  host: string;
  port: number;
  secure?: boolean;
  requireTls?: boolean;
  username?: string;
  password?: string;
  fromEmail: string;
  fromName: string;
  replyToEmail?: string;
  spfConfigured?: boolean;
  dkimConfigured?: boolean;
  dmarcConfigured?: boolean;
  simulateLocalCapture?: boolean;
  inboundWebhookSecret?: string;
}

export class SmtpEmailProvider implements CommunicationProvider {
  readonly providerType = "SMTP_EMAIL" as const;
  readonly channel = "EMAIL" as const;
  private readonly capturedEmails: Array<{
    providerMessageId: string;
    to: string;
    subject: string;
    text: string;
    html?: string;
  }> = [];

  constructor(private readonly options: SmtpProviderOptions) {}

  getCapabilities(): ProviderCapabilities {
    return getDefaultProviderCapabilities("SMTP_EMAIL");
  }

  getCapturedSandboxEmails() {
    return [...this.capturedEmails];
  }

  async validateConfiguration(): Promise<ProviderHealth> {
    try {
      assertNoHeaderInjection(this.options.host, "smtp.host");
      assertNoHeaderInjection(this.options.fromEmail, "smtp.fromEmail");
      assertNoHeaderInjection(this.options.fromName, "smtp.fromName");
      assertSafeOutboundHost(this.options.host, {
        allowHttpLocalDev: this.options.simulateLocalCapture !== false,
      });
    } catch (error) {
      return {
        ok: false,
        status: "AUTH_FAILED",
        executionMode: "DISABLED",
        checkedAtIso: new Date().toISOString(),
        message: error instanceof Error ? error.message : "Invalid SMTP configuration.",
      };
    }

    const mode = resolveProviderExecutionMode({
      configured: Boolean(this.options.host && this.options.fromEmail),
      simulateSandbox: this.options.simulateLocalCapture,
    });

    if (mode === "DISABLED") {
      return {
        ok: false,
        status: "UNCONFIGURED",
        executionMode: mode,
        checkedAtIso: new Date().toISOString(),
        message: "SMTP host or sender email missing.",
      };
    }

    const checklist = evaluateEmailDeliverability(this.options);
    if (mode === "SANDBOX_SIMULATED") {
      return {
        ok: true,
        status: "HEALTHY",
        executionMode: mode,
        checkedAtIso: new Date().toISOString(),
        message: `Local SMTP capture sandbox active for ${this.options.fromEmail}. Provider acceptance is simulated; SPF/DKIM/DMARC ready=${checklist.overallReady}.`,
        diagnostics: {
          spfConfigured: checklist.spfConfigured,
          dkimConfigured: checklist.dkimConfigured,
          dmarcConfigured: checklist.dmarcConfigured,
        },
      };
    }

    try {
      await this.probeSmtpBanner();
      return {
        ok: true,
        status: "HEALTHY",
        executionMode: mode,
        checkedAtIso: new Date().toISOString(),
        message: `Connected and greeted SMTP server ${this.options.host}:${this.options.port}.`,
      };
    } catch (error) {
      return {
        ok: false,
        status: "DEGRADED",
        executionMode: mode,
        checkedAtIso: new Date().toISOString(),
        message: error instanceof Error ? error.message : "SMTP connectivity probe failed.",
      };
    }
  }

  async sendMessage(input: SendMessageInput): Promise<SendMessageResult> {
    const mode = resolveProviderExecutionMode({
      configured: Boolean(this.options.host && this.options.fromEmail),
      simulateSandbox: this.options.simulateLocalCapture,
    });
    if (mode === "DISABLED") {
      return {
        accepted: false,
        simulated: false,
        providerMessageId: null,
        status: "FAILED",
        failureClass: "CHANNEL_DISABLED",
        errorMessage: "SMTP email provider is not configured.",
      };
    }

    let safeRecipient: string;
    let safeSubject: string;
    try {
      safeRecipient = normalizeEmailAddress(input.recipientAddress);
      safeSubject = assertNoHeaderInjection(
        input.subject?.trim() || "Notification from School",
        "email.subject",
      );
      assertNoHeaderInjection(this.options.fromEmail, "smtp.fromEmail");
      assertNoHeaderInjection(this.options.fromName, "smtp.fromName");
      assertSafeOutboundHost(this.options.host, {
        allowHttpLocalDev: mode === "SANDBOX_SIMULATED",
      });
    } catch (error) {
      return {
        accepted: false,
        simulated: mode === "SANDBOX_SIMULATED",
        providerMessageId: null,
        status: "FAILED",
        failureClass: "PERMANENT_INVALID_RECIPIENT",
        errorMessage: error instanceof Error ? error.message : "Unsafe or invalid email headers.",
      };
    }

    const msgId = `<${crypto.createHash("sha256").update(input.idempotencyKey).digest("hex").slice(0, 24)}@arclivo.local>`;
    if (mode === "SANDBOX_SIMULATED") {
      this.capturedEmails.push({
        providerMessageId: msgId,
        to: safeRecipient,
        subject: safeSubject,
        text: input.bodyText,
        html: input.bodyHtml,
      });
      return {
        accepted: true,
        simulated: true,
        providerMessageId: msgId,
        status: "PROVIDER_ACCEPTED",
        failureClass: "NONE",
        estimatedCostMinor: 0,
        currency: "INR",
        rawSummary: {
          mode: "SANDBOX_SIMULATED",
          note: "SMTP acceptance only; recipient inbox delivery depends on external MTAs.",
        },
      };
    }

    try {
      await this.transmitViaSmtp(safeRecipient, safeSubject, input.bodyText, msgId);
      return {
        accepted: true,
        simulated: false,
        providerMessageId: msgId,
        status: "PROVIDER_ACCEPTED",
        failureClass: "NONE",
        estimatedCostMinor: 0,
        currency: "INR",
        rawSummary: {
          mode: "LIVE_EXTERNAL",
          host: this.options.host,
        },
      };
    } catch (error) {
      const msg = error instanceof Error ? error.message : "SMTP transmission failed.";
      const isAuth = /535|auth/i.test(msg);
      return {
        accepted: false,
        simulated: false,
        providerMessageId: null,
        status: "FAILED",
        failureClass: isAuth ? "AUTH_ERROR" : "TRANSIENT",
        errorMessage: msg,
      };
    }
  }

  async verifyWebhook(input: WebhookInput): Promise<VerifiedWebhook> {
    if (!this.options.inboundWebhookSecret) {
      return { verified: false, reason: "Email webhook secret is not configured." };
    }
    const sig = input.headers["x-arclivo-email-signature"] ?? input.headers["x-signature"];
    const ok = verifyWebhookHmacSha256(input.rawBody, sig, this.options.inboundWebhookSecret);
    return ok ? { verified: true } : { verified: false, reason: "Invalid email webhook signature." };
  }

  normalizeEvent(input: unknown): NormalizedMessageEvent[] {
    if (!input || typeof input !== "object") return [];
    const body = input as {
      eventId?: string;
      type?: "bounce" | "complaint" | "inbound" | "delivered";
      messageId?: string;
      from?: string;
      to?: string;
      text?: string;
      reason?: string;
      occurredAt?: string;
    };
    if (!body.eventId) return [];

    if (body.type === "bounce" || body.type === "complaint") {
      return [
        {
          providerEventId: body.eventId,
          providerMessageId: body.messageId,
          eventType: body.type === "bounce" ? "BOUNCE" : "COMPLAINT",
          occurredAtIso: body.occurredAt ?? new Date().toISOString(),
          deliveryStatus: "BOUNCED",
          failureClass: "PERMANENT_INVALID_RECIPIENT",
          recipientAddress: body.to,
          errorDetail: body.reason ?? `Email ${body.type}`,
          rawSummary: { type: body.type },
        },
      ];
    }

    if (body.type === "inbound") {
      return [
        {
          providerEventId: body.eventId,
          providerMessageId: body.messageId,
          eventType: "INBOUND_MESSAGE",
          occurredAtIso: body.occurredAt ?? new Date().toISOString(),
          senderAddress: body.from,
          recipientAddress: body.to,
          textBody: body.text ?? "",
          rawSummary: { type: "inbound" },
        },
      ];
    }

    return [];
  }

  private probeSmtpBanner(): Promise<void> {
    return new Promise((resolve, reject) => {
      const socket = this.options.secure
        ? tls.connect({ host: this.options.host, port: this.options.port, servername: this.options.host })
        : net.createConnection({ host: this.options.host, port: this.options.port });
      socket.setTimeout(5000);
      socket.once("data", (buf) => {
        const line = buf.toString("utf8");
        socket.end("QUIT\r\n");
        if (line.startsWith("220")) resolve();
        else reject(new Error(`Unexpected SMTP banner: ${line.trim()}`));
      });
      socket.once("timeout", () => {
        socket.destroy();
        reject(new Error("SMTP probe timed out"));
      });
      socket.once("error", reject);
    });
  }

  private transmitViaSmtp(
    to: string,
    subject: string,
    textBody: string,
    messageId: string,
  ): Promise<void> {
    return new Promise((resolve, reject) => {
      const socket = this.options.secure
        ? tls.connect({ host: this.options.host, port: this.options.port, servername: this.options.host })
        : net.createConnection({ host: this.options.host, port: this.options.port });
      socket.setTimeout(10_000);

      const safeDomain = this.options.fromEmail.split("@")[1] ?? "arclivo.local";
      const safeBody = textBody.replace(/\r?\n\./g, "\r\n..");
      const commands: string[] = [
        `EHLO ${safeDomain}`,
      ];
      if (this.options.username && this.options.password) {
        const authToken = Buffer.from(
          `\u0000${this.options.username}\u0000${this.options.password}`,
          "utf8",
        ).toString("base64");
        commands.push(`AUTH PLAIN ${authToken}`);
      }
      commands.push(`MAIL FROM:<${this.options.fromEmail}>`);
      commands.push(`RCPT TO:<${to}>`);
      commands.push("DATA");

      let step = -1;
      const sendNext = () => {
        step += 1;
        const cmd = commands[step];
        if (!cmd) {
          socket.end("QUIT\r\n");
          resolve();
          return;
        }
        socket.write(`${cmd}\r\n`);
      };

      socket.on("data", (buf) => {
        const line = buf.toString("utf8").trim();
        const code = Number(line.slice(0, 3));
        if (code >= 400) {
          socket.destroy();
          reject(new Error(`SMTP error response: ${line}`));
          return;
        }
        if (commands[step] === "DATA" && code === 354) {
          const headers = [
            `From: "${this.options.fromName.replace(/"/g, "'")}" <${this.options.fromEmail}>`,
            `To: <${to}>`,
            `Subject: ${subject}`,
            `Message-ID: ${messageId}`,
            `MIME-Version: 1.0`,
            `Content-Type: text/plain; charset=utf-8`,
            ``,
            safeBody,
            `.`,
          ].join("\r\n");
          socket.write(`${headers}\r\n`);
          return;
        }
        if (step < commands.length) {
          sendNext();
        } else {
          socket.end("QUIT\r\n");
          resolve();
        }
      });

      socket.once("timeout", () => {
        socket.destroy();
        reject(new Error("SMTP transaction timed out"));
      });
      socket.once("error", reject);
    });
  }
}
